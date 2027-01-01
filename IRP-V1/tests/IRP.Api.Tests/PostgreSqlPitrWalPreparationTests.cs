// وضعیت مرحله D: آزمون آماده‌سازی WAL برای PITR؛ segment حاوی checkpoint باید از آرشیو کامل جایگزین و حفظ شود.
using IRP.Api;
using Xunit;

namespace IRP.Api.Tests;

public sealed class PostgreSqlPitrWalPreparationTests
{
    [Fact]
    public void PreparePitrStagingWal_PreservesCheckpointSegmentFromArchiveAndRemovesLaterLocalSegments()
    {
        var root = Path.Combine(Path.GetTempPath(), "arya-pitr-wal-test-" + Guid.NewGuid().ToString("N"));
        var baseBackup = Path.Combine(root, "base");
        var stagingWal = Path.Combine(root, "staging", "pg_wal");
        var archive = Path.Combine(root, "archive");
        const string checkpointSegment = "000000010000000000000003";
        const string laterSegment = "000000010000000000000004";

        try
        {
            Directory.CreateDirectory(baseBackup);
            Directory.CreateDirectory(stagingWal);
            Directory.CreateDirectory(Path.Combine(stagingWal, "archive_status"));
            Directory.CreateDirectory(archive);
            File.WriteAllText(Path.Combine(baseBackup, "backup_label"),
                "START WAL LOCATION: 0/3000060 (file " + checkpointSegment + ")\nCHECKPOINT LOCATION: 0/3000098\n");
            File.WriteAllText(Path.Combine(stagingWal, checkpointSegment), "incomplete-checkpoint-segment");
            File.WriteAllText(Path.Combine(stagingWal, laterSegment), "stale-local-segment");
            File.WriteAllText(Path.Combine(stagingWal, laterSegment + ".partial"), "stale-partial-segment");
            File.WriteAllText(Path.Combine(archive, checkpointSegment), "complete-archived-checkpoint-segment");
            File.WriteAllText(Path.Combine(archive, laterSegment), "complete-later-segment");

            var selected = PostgreSqlScheduledBackupService.PreparePitrStagingWal(baseBackup, stagingWal, archive);

            Assert.Equal(checkpointSegment, selected);
            Assert.Equal("complete-archived-checkpoint-segment", File.ReadAllText(Path.Combine(stagingWal, checkpointSegment)));
            Assert.False(File.Exists(Path.Combine(stagingWal, laterSegment)));
            Assert.False(File.Exists(Path.Combine(stagingWal, laterSegment + ".partial")));
            Assert.True(Directory.Exists(Path.Combine(stagingWal, "archive_status")));
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public void PreparePitrStagingWal_FailsClosedWhenCheckpointSegmentIsNotArchived()
    {
        var root = Path.Combine(Path.GetTempPath(), "arya-pitr-wal-test-" + Guid.NewGuid().ToString("N"));
        var baseBackup = Path.Combine(root, "base");
        var stagingWal = Path.Combine(root, "staging", "pg_wal");
        var archive = Path.Combine(root, "archive");
        const string checkpointSegment = "000000010000000000000003";

        try
        {
            Directory.CreateDirectory(baseBackup);
            Directory.CreateDirectory(stagingWal);
            Directory.CreateDirectory(archive);
            File.WriteAllText(Path.Combine(baseBackup, "backup_label"),
                "START WAL LOCATION: 0/3000060 (file " + checkpointSegment + ")\nCHECKPOINT LOCATION: 0/3000098\n");
            File.WriteAllText(Path.Combine(stagingWal, checkpointSegment), "original-checkpoint-segment");

            Assert.Throws<FileNotFoundException>(() =>
                PostgreSqlScheduledBackupService.PreparePitrStagingWal(baseBackup, stagingWal, archive));

            Assert.Equal("original-checkpoint-segment", File.ReadAllText(Path.Combine(stagingWal, checkpointSegment)));
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, recursive: true);
        }
    }

    [Fact]
    public void PreparePitrStagingWal_RejectsBackupLabelWithoutStartWalSegment()
    {
        var root = Path.Combine(Path.GetTempPath(), "arya-pitr-wal-test-" + Guid.NewGuid().ToString("N"));
        var baseBackup = Path.Combine(root, "base");
        var stagingWal = Path.Combine(root, "staging", "pg_wal");
        var archive = Path.Combine(root, "archive");

        try
        {
            Directory.CreateDirectory(baseBackup);
            Directory.CreateDirectory(stagingWal);
            Directory.CreateDirectory(archive);
            File.WriteAllText(Path.Combine(baseBackup, "backup_label"), "CHECKPOINT LOCATION: 0/3000098\n");

            Assert.Throws<InvalidDataException>(() =>
                PostgreSqlScheduledBackupService.PreparePitrStagingWal(baseBackup, stagingWal, archive));
        }
        finally
        {
            if (Directory.Exists(root)) Directory.Delete(root, recursive: true);
        }
    }
}

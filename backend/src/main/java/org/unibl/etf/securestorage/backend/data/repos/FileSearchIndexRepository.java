package org.unibl.etf.securestorage.backend.data.repos;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.unibl.etf.securestorage.backend.data.entities.FileSearchIndex;

import java.util.List;
import java.util.UUID;

public interface FileSearchIndexRepository extends JpaRepository<FileSearchIndex, UUID> {

    @Query("SELECT fsi.fileId FROM FileSearchIndex fsi " +
            "WHERE fsi.ownerId = :ownerId AND fsi.tokenHash IN :hashes " +
            "GROUP BY fsi.fileId HAVING COUNT(DISTINCT fsi.tokenHash) = :hashCount")
    List<UUID> findFileIdsMatchingAllHashes(
            @Param("ownerId") UUID ownerId,
            @Param("hashes") List<String> hashes,
            @Param("hashCount") long hashCount);

    void deleteByFileId(UUID fileId);
}

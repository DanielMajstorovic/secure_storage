package org.unibl.etf.securestorage.backend.data.repos;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.unibl.etf.securestorage.backend.data.entities.FileEntity;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FileRepository extends JpaRepository<FileEntity, UUID> {

    @Query("SELECT f FROM FileEntity f WHERE f.ownerId = :ownerId AND f.trashed = false " +
            "AND (:parentId IS NULL AND f.parentId IS NULL OR f.parentId = :parentId) " +
            "AND (:fileType IS NULL OR f.fileType = :fileType)")
    Page<FileEntity> findByOwnerAndParent(
            @Param("ownerId") UUID ownerId,
            @Param("parentId") UUID parentId,
            @Param("fileType") String fileType,
            Pageable pageable);

    @Query("SELECT f FROM FileEntity f WHERE f.ownerId = :ownerId AND f.trashed = true")
    Page<FileEntity> findTrashed(@Param("ownerId") UUID ownerId, Pageable pageable);

    Optional<FileEntity> findByIdAndOwnerId(UUID id, UUID ownerId);

    List<FileEntity> findByIdInAndOwnerId(List<UUID> ids, UUID ownerId);

    @Query("SELECT f FROM FileEntity f WHERE f.parentId = :parentId AND f.ownerId = :ownerId")
    List<FileEntity> findChildren(@Param("parentId") UUID parentId, @Param("ownerId") UUID ownerId);

    @Query("SELECT f FROM FileEntity f WHERE f.ownerId = :ownerId AND f.folder = true AND f.trashed = false")
    List<FileEntity> findAllFolders(@Param("ownerId") UUID ownerId);
}

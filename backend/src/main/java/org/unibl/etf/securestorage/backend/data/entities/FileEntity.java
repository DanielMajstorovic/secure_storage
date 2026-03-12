package org.unibl.etf.securestorage.backend.data.entities;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "files")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FileEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private UUID ownerId;

    private UUID parentId;

    @Column(nullable = false)
    private boolean folder;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String encryptedName;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String nameIv;

    @Column(columnDefinition = "TEXT")
    private String encryptedFileKey;

    @Column(columnDefinition = "TEXT")
    private String fileKeyIv;

    @Column(columnDefinition = "TEXT")
    private String contentIv;

    private String storageKey;

    private Long fileSize;

    private String extension;

    private String fileType;

    @Column(nullable = false)
    private boolean trashed;

    private Instant trashedAt;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;
}

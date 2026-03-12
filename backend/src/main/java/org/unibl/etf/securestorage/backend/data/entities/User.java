package org.unibl.etf.securestorage.backend.data.entities;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String encryptedMasterKey;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String iv;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String salt;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String hak;

    @Column(columnDefinition = "TEXT")
    private String recoveryEncryptedMasterKey;

    @Column(columnDefinition = "TEXT")
    private String recoveryIv;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;
}

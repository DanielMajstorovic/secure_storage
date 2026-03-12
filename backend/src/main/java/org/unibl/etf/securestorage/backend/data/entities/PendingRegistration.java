package org.unibl.etf.securestorage.backend.data.entities;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "pending_registrations")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PendingRegistration {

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

    @Column(nullable = false)
    private String verificationCode;

    @Column(nullable = false)
    private Instant expiresAt;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;
}

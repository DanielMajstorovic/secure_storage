package org.unibl.etf.securestorage.backend.data.repos;

import org.springframework.data.jpa.repository.JpaRepository;
import org.unibl.etf.securestorage.backend.data.entities.User;

import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String email);
}

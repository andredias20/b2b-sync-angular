package com.b2bsync.backend.repo;

import com.b2bsync.backend.domain.Account;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AccountRepo extends JpaRepository<Account, String> {
  java.util.Optional<Account> findByUserId(String userId);
}

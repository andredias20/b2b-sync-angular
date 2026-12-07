package com.b2bsync.backend.repo;

import com.b2bsync.backend.domain.Connection;
import jakarta.persistence.LockModeType;
import java.util.*;
import org.springframework.data.jpa.repository.*;

public interface ConnectionRepo extends JpaRepository<Connection, Long> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<Connection> findByIdAndOwnerId(String id, String ownerId);

  List<Connection> findByOwnerId(String ownerId);
}

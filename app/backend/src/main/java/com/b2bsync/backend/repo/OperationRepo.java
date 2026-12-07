package com.b2bsync.backend.repo;

import com.b2bsync.backend.domain.Operation;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OperationRepo extends JpaRepository<Operation, Long> {
  Optional<Operation> findByConnectionIdAndSaleReference(String connectionId, String saleReference);

  @org.springframework.data.jpa.repository.Query(
      "select count(o) > 0 from Operation o where o.connectionId = :connection and (o.saleEventId ="
          + " :id or o.payoutEventId = :id)")
  boolean eventExists(String connection, String id);

  List<Operation> findAllByConnectionIdIn(Collection<String> ids);
}

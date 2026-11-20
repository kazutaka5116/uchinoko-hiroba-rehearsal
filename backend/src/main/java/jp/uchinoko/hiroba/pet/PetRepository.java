package jp.uchinoko.hiroba.pet;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PetRepository extends JpaRepository<Pet, Long> {

    @EntityGraph(attributePaths = "owner")
    List<Pet> findByOwnerIdOrderByCreatedAtAsc(Long ownerId);

    @EntityGraph(attributePaths = "owner")
    List<Pet> findByNameContainingIgnoreCaseOrderByCreatedAtDesc(String name);
}

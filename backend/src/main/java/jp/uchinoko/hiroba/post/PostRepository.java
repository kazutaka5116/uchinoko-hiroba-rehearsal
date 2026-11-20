package jp.uchinoko.hiroba.post;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface PostRepository extends JpaRepository<Post, Long> {

    @EntityGraph(attributePaths = "pet")
    List<Post> findByPetIdInOrderByCreatedAtDescIdDesc(Collection<Long> petIds, Pageable pageable);

    @EntityGraph(attributePaths = "pet")
    List<Post> findByPetIdOrderByCreatedAtDescIdDesc(Long petId, Pageable pageable);

    @Query("select p.pet.id, count(p) from Post p where p.pet.id in :petIds group by p.pet.id")
    List<Object[]> countByPetIds(@Param("petIds") Collection<Long> petIds);
}

package jp.uchinoko.hiroba.follow;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface FollowRepository extends JpaRepository<Follow, Long> {

    Optional<Follow> findByFollowerIdAndPetId(Long followerId, Long petId);

    boolean existsByFollowerIdAndPetId(Long followerId, Long petId);

    @Query("select f.pet.id from Follow f where f.follower.id = :userId")
    List<Long> findFollowedPetIds(@Param("userId") Long userId);

    @Query("select f.pet.id, count(f) from Follow f where f.pet.id in :petIds group by f.pet.id")
    List<Object[]> countByPetIds(@Param("petIds") Collection<Long> petIds);
}

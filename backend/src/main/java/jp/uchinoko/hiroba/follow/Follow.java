package jp.uchinoko.hiroba.follow;

import jakarta.persistence.*;
import java.time.Instant;
import jp.uchinoko.hiroba.common.Times;
import jp.uchinoko.hiroba.pet.Pet;
import jp.uchinoko.hiroba.user.User;

/** ユーザーがペットをフォローしていること。 */
@Entity
@Table(name = "follows")
public class Follow {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "follower_id")
    private User follower;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pet_id")
    private Pet pet;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Follow() {}

    public Follow(User follower, Pet pet) {
        this.follower = follower;
        this.pet = pet;
    }

    @PrePersist
    void onCreate() {
        createdAt = Times.now();
    }

    public Long getId() {
        return id;
    }

    public User getFollower() {
        return follower;
    }

    public Pet getPet() {
        return pet;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

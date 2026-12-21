package jp.uchinoko.hiroba.post;

import jakarta.persistence.*;
import java.time.Instant;
import jp.uchinoko.hiroba.common.Times;
import jp.uchinoko.hiroba.pet.Pet;

/** ペットとしての投稿（写真＋ひとこと）。 */
@Entity
@Table(name = "posts")
public class Post {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pet_id")
    private Pet pet;

    private String caption;

    @Column(name = "image_key", nullable = false)
    private String imageKey;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Post() {}

    public Post(Pet pet, String caption, String imageKey) {
        this.pet = pet;
        this.caption = caption;
        this.imageKey = imageKey;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Times.now();
        }
    }

    public Long getId() {
        return id;
    }

    public Pet getPet() {
        return pet;
    }

    public String getCaption() {
        return caption;
    }

    public String getImageKey() {
        return imageKey;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    /** サンプルデータで投稿日時をずらすために使う。 */
    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}

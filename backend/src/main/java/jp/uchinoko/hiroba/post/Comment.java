package jp.uchinoko.hiroba.post;

import jakarta.persistence.*;
import java.time.Instant;
import jp.uchinoko.hiroba.common.Times;
import jp.uchinoko.hiroba.user.User;

@Entity
@Table(name = "comments")
public class Comment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "post_id")
    private Post post;

    @Column(nullable = false)
    private String body;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Comment() {}

    public Comment(User user, Post post, String body) {
        this.user = user;
        this.post = post;
        this.body = body;
    }

    @PrePersist
    void onCreate() {
        createdAt = Times.now();
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public Post getPost() {
        return post;
    }

    public String getBody() {
        return body;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

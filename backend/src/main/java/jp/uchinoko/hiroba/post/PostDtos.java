package jp.uchinoko.hiroba.post;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jp.uchinoko.hiroba.pet.PetDtos.PetSummary;
import jp.uchinoko.hiroba.user.UserSummary;

import java.time.Instant;

public final class PostDtos {

    private PostDtos() {
    }

    public record PostResponse(
            Long id,
            PetSummary pet,
            String caption,
            String imageUrl,
            Instant createdAt,
            long likeCount,
            boolean likedByMe,
            long commentCount,
            boolean mine) {
    }

    public record CommentRequest(
            @NotBlank @Size(max = 500) String body) {
    }

    public record CommentResponse(
            Long id,
            UserSummary user,
            String body,
            Instant createdAt,
            boolean mine) {

        public static CommentResponse from(Comment c, Long viewerId) {
            return new CommentResponse(c.getId(), UserSummary.from(c.getUser()), c.getBody(), c.getCreatedAt(),
                    c.getUser().getId().equals(viewerId));
        }
    }
}

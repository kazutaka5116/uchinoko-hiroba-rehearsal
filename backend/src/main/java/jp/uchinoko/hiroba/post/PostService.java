package jp.uchinoko.hiroba.post;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import jp.uchinoko.hiroba.common.Counts;
import jp.uchinoko.hiroba.common.Errors;
import jp.uchinoko.hiroba.follow.FollowRepository;
import jp.uchinoko.hiroba.image.ImageStorage;
import jp.uchinoko.hiroba.pet.Pet;
import jp.uchinoko.hiroba.pet.PetDtos.PetSummary;
import jp.uchinoko.hiroba.pet.PetRepository;
import jp.uchinoko.hiroba.pet.PetService;
import jp.uchinoko.hiroba.post.PostDtos.CommentResponse;
import jp.uchinoko.hiroba.post.PostDtos.PostResponse;
import jp.uchinoko.hiroba.user.UserRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@Transactional(readOnly = true)
public class PostService {

    public static final int PAGE_SIZE = 20;

    private final PostRepository posts;
    private final LikeRepository likes;
    private final CommentRepository comments;
    private final FollowRepository follows;
    private final PetRepository pets;
    private final UserRepository users;
    private final PetService petService;
    private final ImageStorage images;

    public PostService(
            PostRepository posts,
            LikeRepository likes,
            CommentRepository comments,
            FollowRepository follows,
            PetRepository pets,
            UserRepository users,
            PetService petService,
            ImageStorage images) {
        this.posts = posts;
        this.likes = likes;
        this.comments = comments;
        this.follows = follows;
        this.pets = pets;
        this.users = users;
        this.petService = petService;
        this.images = images;
    }

    /** タイムライン：フォローしているペットと、自分のペットの投稿を新しい順に返す。 */
    public List<PostResponse> timeline(Long userId, int page) {
        List<Long> petIds = new ArrayList<>(follows.findFollowedPetIds(userId));
        pets.findByOwnerIdOrderByCreatedAtAsc(userId).forEach(p -> petIds.add(p.getId()));
        if (petIds.isEmpty()) {
            return List.of();
        }
        return toResponses(
                posts.findByPetIdInOrderByCreatedAtDescIdDesc(petIds, PageRequest.of(page, PAGE_SIZE)), userId);
    }

    public List<PostResponse> listByPet(Long petId, Long viewerId, int page) {
        petService.find(petId);
        return toResponses(
                posts.findByPetIdOrderByCreatedAtDescIdDesc(petId, PageRequest.of(page, PAGE_SIZE)), viewerId);
    }

    public PostResponse get(Long postId, Long viewerId) {
        return toResponses(List.of(find(postId)), viewerId).getFirst();
    }

    @Transactional
    public PostResponse create(Long petId, String caption, MultipartFile image, Long userId) {
        Pet pet = petService.findOwned(petId, userId);
        if (caption != null && caption.length() > 1000) {
            throw Errors.badRequest("ひとことは1000文字までです");
        }
        String key = images.save(image);
        Post post = posts.save(new Post(pet, caption == null || caption.isBlank() ? null : caption.trim(), key));
        return get(post.getId(), userId);
    }

    @Transactional
    public void delete(Long postId, Long userId) {
        Post post = find(postId);
        if (!post.getPet().isOwnedBy(userId)) {
            throw Errors.forbidden();
        }
        posts.delete(post);
    }

    @Transactional
    public void like(Long postId, Long userId) {
        Post post = find(postId);
        if (likes.findByUserIdAndPostId(userId, postId).isEmpty()) {
            likes.save(new Like(users.getReferenceById(userId), post));
        }
    }

    @Transactional
    public void unlike(Long postId, Long userId) {
        likes.findByUserIdAndPostId(userId, postId).ifPresent(likes::delete);
    }

    public List<CommentResponse> listComments(Long postId, Long viewerId) {
        find(postId);
        return comments.findByPostIdOrderByCreatedAtAscIdAsc(postId).stream()
                .map(c -> CommentResponse.from(c, viewerId))
                .toList();
    }

    @Transactional
    public CommentResponse addComment(Long postId, String body, Long userId) {
        Post post = find(postId);
        Comment comment = comments.save(new Comment(users.getReferenceById(userId), post, body.trim()));
        return CommentResponse.from(comments.findById(comment.getId()).orElseThrow(), userId);
    }

    @Transactional
    public void deleteComment(Long postId, Long commentId, Long userId) {
        Comment comment = comments.findById(commentId)
                .filter(c -> c.getPost().getId().equals(postId))
                .orElseThrow(() -> Errors.notFound("コメント"));
        if (!comment.getUser().getId().equals(userId)) {
            throw Errors.forbidden();
        }
        comments.delete(comment);
    }

    private Post find(Long postId) {
        return posts.findById(postId).orElseThrow(() -> Errors.notFound("投稿"));
    }

    private List<PostResponse> toResponses(List<Post> list, Long viewerId) {
        if (list.isEmpty()) {
            return List.of();
        }
        List<Long> ids = list.stream().map(Post::getId).toList();
        Map<Long, Long> likeCounts = Counts.toMap(likes.countByPostIds(ids));
        Map<Long, Long> commentCounts = Counts.toMap(comments.countByPostIds(ids));
        Set<Long> liked = new HashSet<>(likes.findLikedPostIds(viewerId, ids));

        return list.stream()
                .map(post -> new PostResponse(
                        post.getId(),
                        PetSummary.from(post.getPet()),
                        post.getCaption(),
                        ImageStorage.url(post.getImageKey()),
                        post.getCreatedAt(),
                        likeCounts.getOrDefault(post.getId(), 0L),
                        liked.contains(post.getId()),
                        commentCounts.getOrDefault(post.getId(), 0L),
                        post.getPet().isOwnedBy(viewerId)))
                .toList();
    }
}

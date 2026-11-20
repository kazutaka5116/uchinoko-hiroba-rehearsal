package jp.uchinoko.hiroba.post;

import jakarta.validation.Valid;
import jp.uchinoko.hiroba.auth.AuthUser;
import jp.uchinoko.hiroba.post.PostDtos.CommentRequest;
import jp.uchinoko.hiroba.post.PostDtos.CommentResponse;
import jp.uchinoko.hiroba.post.PostDtos.PostResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api")
public class PostController {

    private final PostService postService;

    public PostController(PostService postService) {
        this.postService = postService;
    }

    /** タイムライン。page は 0 始まり、1ページ20件。 */
    @GetMapping("/timeline")
    public List<PostResponse> timeline(@RequestParam(defaultValue = "0") int page,
                                       @AuthenticationPrincipal AuthUser me) {
        return postService.timeline(me.getId(), Math.max(page, 0));
    }

    @GetMapping("/pets/{petId}/posts")
    public List<PostResponse> listByPet(@PathVariable Long petId,
                                        @RequestParam(defaultValue = "0") int page,
                                        @AuthenticationPrincipal AuthUser me) {
        return postService.listByPet(petId, me.getId(), Math.max(page, 0));
    }

    /** 投稿する。petId は自分のペットに限る。画像は必須。 */
    @PostMapping(path = "/posts", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public PostResponse create(@RequestParam Long petId,
                               @RequestParam(required = false) String caption,
                               @RequestParam(value = "image", required = false) MultipartFile image,
                               @AuthenticationPrincipal AuthUser me) {
        return postService.create(petId, caption, image, me.getId());
    }

    @GetMapping("/posts/{id}")
    public PostResponse get(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        return postService.get(id, me.getId());
    }

    @DeleteMapping("/posts/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        postService.delete(id, me.getId());
    }

    @PutMapping("/posts/{id}/like")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void like(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        postService.like(id, me.getId());
    }

    @DeleteMapping("/posts/{id}/like")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unlike(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        postService.unlike(id, me.getId());
    }

    @GetMapping("/posts/{id}/comments")
    public List<CommentResponse> comments(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        return postService.listComments(id, me.getId());
    }

    @PostMapping("/posts/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public CommentResponse addComment(@PathVariable Long id, @Valid @RequestBody CommentRequest req,
                                      @AuthenticationPrincipal AuthUser me) {
        return postService.addComment(id, req.body(), me.getId());
    }

    @DeleteMapping("/posts/{id}/comments/{commentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteComment(@PathVariable Long id, @PathVariable Long commentId,
                              @AuthenticationPrincipal AuthUser me) {
        postService.deleteComment(id, commentId, me.getId());
    }
}

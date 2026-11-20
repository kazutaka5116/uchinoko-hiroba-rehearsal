package jp.uchinoko.hiroba.follow;

import jp.uchinoko.hiroba.auth.AuthUser;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/pets/{petId}/follow")
public class FollowController {

    private final FollowService followService;

    public FollowController(FollowService followService) {
        this.followService = followService;
    }

    @PutMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void follow(@PathVariable Long petId, @AuthenticationPrincipal AuthUser me) {
        followService.follow(me.getId(), petId);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unfollow(@PathVariable Long petId, @AuthenticationPrincipal AuthUser me) {
        followService.unfollow(me.getId(), petId);
    }
}

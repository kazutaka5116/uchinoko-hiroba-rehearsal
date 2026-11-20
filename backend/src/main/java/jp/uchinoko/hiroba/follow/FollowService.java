package jp.uchinoko.hiroba.follow;

import jp.uchinoko.hiroba.common.Errors;
import jp.uchinoko.hiroba.pet.Pet;
import jp.uchinoko.hiroba.pet.PetService;
import jp.uchinoko.hiroba.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class FollowService {

    private final FollowRepository follows;
    private final UserRepository users;
    private final PetService petService;

    public FollowService(FollowRepository follows, UserRepository users, PetService petService) {
        this.follows = follows;
        this.users = users;
        this.petService = petService;
    }

    /** ペットをフォローする。すでにフォロー済みなら何もしない。自分のペットはフォローできない。 */
    public void follow(Long userId, Long petId) {
        Pet pet = petService.find(petId);
        if (pet.isOwnedBy(userId)) {
            throw Errors.badRequest("自分のペットはフォローできません");
        }
        if (follows.existsByFollowerIdAndPetId(userId, petId)) {
            return;
        }
        follows.save(new Follow(users.getReferenceById(userId), pet));
    }

    public void unfollow(Long userId, Long petId) {
        follows.findByFollowerIdAndPetId(userId, petId).ifPresent(follows::delete);
    }
}

package jp.uchinoko.hiroba.pet;

import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.MonthDay;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import jp.uchinoko.hiroba.common.Counts;
import jp.uchinoko.hiroba.common.Errors;
import jp.uchinoko.hiroba.follow.FollowRepository;
import jp.uchinoko.hiroba.image.ImageStorage;
import jp.uchinoko.hiroba.pet.PetDtos.Birthday;
import jp.uchinoko.hiroba.pet.PetDtos.PetRequest;
import jp.uchinoko.hiroba.pet.PetDtos.PetResponse;
import jp.uchinoko.hiroba.post.PostRepository;
import jp.uchinoko.hiroba.user.User;
import jp.uchinoko.hiroba.user.UserRepository;
import jp.uchinoko.hiroba.user.UserSummary;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@Transactional(readOnly = true)
public class PetService {

    private final PetRepository pets;
    private final UserRepository users;
    private final FollowRepository follows;
    private final PostRepository posts;
    private final ImageStorage images;

    public PetService(
            PetRepository pets,
            UserRepository users,
            FollowRepository follows,
            PostRepository posts,
            ImageStorage images) {
        this.pets = pets;
        this.users = users;
        this.follows = follows;
        this.posts = posts;
        this.images = images;
    }

    public PetResponse get(Long petId, Long viewerId) {
        return toResponses(List.of(find(petId)), viewerId).getFirst();
    }

    public List<PetResponse> search(String query, Long viewerId) {
        String q = query == null ? "" : query.trim();
        return toResponses(pets.findByNameContainingIgnoreCaseOrderByCreatedAtDesc(q), viewerId);
    }

    public List<PetResponse> listByOwner(Long ownerId, Long viewerId) {
        return toResponses(pets.findByOwnerIdOrderByCreatedAtAsc(ownerId), viewerId);
    }

    public List<PetResponse> listFollowing(Long viewerId) {
        List<Long> ids = follows.findFollowedPetIds(viewerId);
        return toResponses(pets.findAllById(ids), viewerId);
    }

    @Transactional
    public PetResponse create(PetRequest req, Long ownerId) {
        User owner = users.getReferenceById(ownerId);
        Pet pet = new Pet(owner, req.name().trim(), req.species());
        apply(pet, req);
        pets.save(pet);
        return get(pet.getId(), ownerId);
    }

    @Transactional
    public PetResponse update(Long petId, PetRequest req, Long userId) {
        Pet pet = findOwned(petId, userId);
        pet.setName(req.name().trim());
        pet.setSpecies(req.species());
        apply(pet, req);
        return get(pet.getId(), userId);
    }

    @Transactional
    public PetResponse updateAvatar(Long petId, MultipartFile file, Long userId) {
        Pet pet = findOwned(petId, userId);
        pet.setAvatarKey(images.save(file));
        return get(pet.getId(), userId);
    }

    public Pet find(Long petId) {
        return pets.findById(petId).orElseThrow(() -> Errors.notFound("ペット"));
    }

    public Pet findOwned(Long petId, Long userId) {
        Pet pet = find(petId);
        if (!pet.isOwnedBy(userId)) {
            throw Errors.forbidden();
        }
        return pet;
    }

    private void apply(Pet pet, PetRequest req) {
        pet.setBio(blankToNull(req.bio()));
        validateBirthday(req.birthYear(), req.birthMonth(), req.birthDay());
        pet.setBirthday(req.birthYear(), req.birthMonth(), req.birthDay());
        pet.setBirthdayPublic(req.birthdayPublic());
        pet.setMemorial(req.memorial());
    }

    /** 月と日は両方そろって指定する。年は省略できる。存在しない日付はエラーにする。 */
    static void validateBirthday(Integer year, Integer month, Integer day) {
        if (month == null && day == null) {
            if (year != null) {
                throw Errors.badRequest("誕生日は月と日を指定してください");
            }
            return;
        }
        if (month == null || day == null) {
            throw Errors.badRequest("誕生日は月と日を指定してください");
        }
        try {
            MonthDay.of(month, day);
            if (year != null) {
                LocalDate.of(year, month, day);
            }
        } catch (DateTimeException e) {
            throw Errors.badRequest("存在しない日付です");
        }
    }

    private List<PetResponse> toResponses(List<Pet> list, Long viewerId) {
        if (list.isEmpty()) {
            return List.of();
        }
        List<Long> ids = list.stream().map(Pet::getId).toList();
        Map<Long, Long> followerCounts = Counts.toMap(follows.countByPetIds(ids));
        Map<Long, Long> postCounts = Counts.toMap(posts.countByPetIds(ids));
        Set<Long> followed = new HashSet<>(follows.findFollowedPetIds(viewerId));

        return list.stream()
                .map(pet -> {
                    boolean mine = pet.isOwnedBy(viewerId);
                    return new PetResponse(
                            pet.getId(),
                            pet.getName(),
                            pet.getSpecies(),
                            pet.getBio(),
                            ImageStorage.url(pet.getAvatarKey()),
                            UserSummary.from(pet.getOwner()),
                            birthdayVisibleTo(pet, mine),
                            pet.isBirthdayPublic(),
                            pet.isMemorial(),
                            followerCounts.getOrDefault(pet.getId(), 0L),
                            postCounts.getOrDefault(pet.getId(), 0L),
                            followed.contains(pet.getId()),
                            mine);
                })
                .toList();
    }

    private static Birthday birthdayVisibleTo(Pet pet, boolean viewerIsOwner) {
        if (!pet.hasBirthday()) {
            return null;
        }
        if (!pet.isBirthdayPublic() && !viewerIsOwner) {
            return null;
        }
        return new Birthday(pet.getBirthYear(), pet.getBirthMonth(), pet.getBirthDay());
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}

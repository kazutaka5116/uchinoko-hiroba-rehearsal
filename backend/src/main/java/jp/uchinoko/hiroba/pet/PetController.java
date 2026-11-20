package jp.uchinoko.hiroba.pet;

import jakarta.validation.Valid;
import jp.uchinoko.hiroba.auth.AuthUser;
import jp.uchinoko.hiroba.pet.PetDtos.PetRequest;
import jp.uchinoko.hiroba.pet.PetDtos.PetResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api")
public class PetController {

    private final PetService petService;

    public PetController(PetService petService) {
        this.petService = petService;
    }

    /** ペットを探す（名前の部分一致）。q を省略すると全件。 */
    @GetMapping("/pets")
    public List<PetResponse> search(@RequestParam(required = false) String q, @AuthenticationPrincipal AuthUser me) {
        return petService.search(q, me.getId());
    }

    @GetMapping("/pets/{id}")
    public PetResponse get(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        return petService.get(id, me.getId());
    }

    @PostMapping("/pets")
    @ResponseStatus(HttpStatus.CREATED)
    public PetResponse create(@Valid @RequestBody PetRequest req, @AuthenticationPrincipal AuthUser me) {
        return petService.create(req, me.getId());
    }

    @PutMapping("/pets/{id}")
    public PetResponse update(@PathVariable Long id, @Valid @RequestBody PetRequest req,
                              @AuthenticationPrincipal AuthUser me) {
        return petService.update(id, req, me.getId());
    }

    @PostMapping(path = "/pets/{id}/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public PetResponse updateAvatar(@PathVariable Long id,
                                    @RequestParam("image") MultipartFile image,
                                    @AuthenticationPrincipal AuthUser me) {
        return petService.updateAvatar(id, image, me.getId());
    }

    /** 自分のペット一覧。 */
    @GetMapping("/me/pets")
    public List<PetResponse> myPets(@AuthenticationPrincipal AuthUser me) {
        return petService.listByOwner(me.getId(), me.getId());
    }

    /** 自分がフォローしているペット一覧。 */
    @GetMapping("/me/following")
    public List<PetResponse> following(@AuthenticationPrincipal AuthUser me) {
        return petService.listFollowing(me.getId());
    }
}

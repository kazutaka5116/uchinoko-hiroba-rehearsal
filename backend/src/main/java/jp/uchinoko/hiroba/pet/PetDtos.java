package jp.uchinoko.hiroba.pet;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jp.uchinoko.hiroba.image.ImageStorage;
import jp.uchinoko.hiroba.user.UserSummary;

public final class PetDtos {

    private PetDtos() {
    }

    /** ペットの登録・更新。誕生日は年・月・日を別々に受け取る（年は省略できる）。 */
    public record PetRequest(
            @NotBlank @Size(max = 50) String name,
            @NotNull Species species,
            @Size(max = 500) String bio,
            @Min(1900) @Max(9999) Integer birthYear,
            @Min(1) @Max(12) Integer birthMonth,
            @Min(1) @Max(31) Integer birthDay,
            boolean birthdayPublic,
            boolean memorial) {
    }

    /** 誕生日。年が不明な場合、year は null。 */
    public record Birthday(
            Integer year,
            int month,
            int day) {
    }

    public record PetSummary(
            Long id,
            String name,
            Species species,
            String avatarUrl,
            boolean memorial) {

        public static PetSummary from(Pet pet) {
            return new PetSummary(pet.getId(), pet.getName(), pet.getSpecies(),
                    ImageStorage.url(pet.getAvatarKey()), pet.isMemorial());
        }
    }

    /**
     * ペットのプロフィール。
     * birthday は、誕生日が未登録の場合と、非公開で閲覧者が飼い主でない場合に null になる。
     */
    public record PetResponse(
            Long id,
            String name,
            Species species,
            String bio,
            String avatarUrl,
            UserSummary owner,
            Birthday birthday,
            boolean birthdayPublic,
            boolean memorial,
            long followerCount,
            long postCount,
            boolean followedByMe,
            boolean mine) {
    }
}

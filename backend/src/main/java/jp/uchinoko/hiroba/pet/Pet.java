package jp.uchinoko.hiroba.pet;

import jakarta.persistence.*;
import java.time.Instant;
import jp.uchinoko.hiroba.common.Times;
import jp.uchinoko.hiroba.user.User;

/** ペットのアカウント。 */
@Entity
@Table(name = "pets")
public class Pet {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id")
    private User owner;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Species species;

    private String bio;

    @Column(name = "avatar_key")
    private String avatarKey;

    /** 誕生年。不明な場合は null。 */
    @Column(name = "birth_year")
    private Integer birthYear;

    /** 誕生月（1〜12）。誕生日が未登録の場合は null。 */
    @Column(name = "birth_month")
    private Integer birthMonth;

    /** 誕生日の日（1〜31）。誕生日が未登録の場合は null。 */
    @Column(name = "birth_day")
    private Integer birthDay;

    /** 誕生日をほかのユーザーに公開するか。 */
    @Column(name = "birthday_public", nullable = false)
    private boolean birthdayPublic = true;

    /** 亡くなったペットのメモリアルアカウントか。 */
    @Column(nullable = false)
    private boolean memorial;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Pet() {}

    public Pet(User owner, String name, Species species) {
        this.owner = owner;
        this.name = name;
        this.species = species;
    }

    @PrePersist
    void onCreate() {
        createdAt = Times.now();
    }

    public boolean isOwnedBy(Long userId) {
        return owner.getId().equals(userId);
    }

    public boolean hasBirthday() {
        return birthMonth != null && birthDay != null;
    }

    public void setBirthday(Integer year, Integer month, Integer day) {
        this.birthYear = year;
        this.birthMonth = month;
        this.birthDay = day;
    }

    public Long getId() {
        return id;
    }

    public User getOwner() {
        return owner;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public Species getSpecies() {
        return species;
    }

    public void setSpecies(Species species) {
        this.species = species;
    }

    public String getBio() {
        return bio;
    }

    public void setBio(String bio) {
        this.bio = bio;
    }

    public String getAvatarKey() {
        return avatarKey;
    }

    public void setAvatarKey(String avatarKey) {
        this.avatarKey = avatarKey;
    }

    public Integer getBirthYear() {
        return birthYear;
    }

    public Integer getBirthMonth() {
        return birthMonth;
    }

    public Integer getBirthDay() {
        return birthDay;
    }

    public boolean isBirthdayPublic() {
        return birthdayPublic;
    }

    public void setBirthdayPublic(boolean birthdayPublic) {
        this.birthdayPublic = birthdayPublic;
    }

    public boolean isMemorial() {
        return memorial;
    }

    public void setMemorial(boolean memorial) {
        this.memorial = memorial;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}

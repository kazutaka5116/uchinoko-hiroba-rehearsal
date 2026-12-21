package jp.uchinoko.hiroba.seed;

import java.time.Duration;
import jp.uchinoko.hiroba.common.Times;
import jp.uchinoko.hiroba.follow.Follow;
import jp.uchinoko.hiroba.follow.FollowRepository;
import jp.uchinoko.hiroba.pet.Pet;
import jp.uchinoko.hiroba.pet.PetRepository;
import jp.uchinoko.hiroba.pet.Species;
import jp.uchinoko.hiroba.post.Comment;
import jp.uchinoko.hiroba.post.CommentRepository;
import jp.uchinoko.hiroba.post.Like;
import jp.uchinoko.hiroba.post.LikeRepository;
import jp.uchinoko.hiroba.post.Post;
import jp.uchinoko.hiroba.post.PostRepository;
import jp.uchinoko.hiroba.user.User;
import jp.uchinoko.hiroba.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * 起動時、DB にユーザーが1人もいなければサンプルデータを入れる。
 * {@code app.seed.enabled=false} で無効にできる。
 * <p>
 * ログイン用アカウント（パスワードはすべて {@value #PASSWORD}）：
 * hana@example.com / taro@example.com / yuki@example.com
 */
@Component
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true")
public class DataSeeder implements ApplicationRunner {

    static final String PASSWORD = "password123";

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final UserRepository users;
    private final PetRepository pets;
    private final FollowRepository follows;
    private final PostRepository posts;
    private final LikeRepository likes;
    private final CommentRepository comments;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(
            UserRepository users,
            PetRepository pets,
            FollowRepository follows,
            PostRepository posts,
            LikeRepository likes,
            CommentRepository comments,
            PasswordEncoder passwordEncoder) {
        this.users = users;
        this.pets = pets;
        this.follows = follows;
        this.posts = posts;
        this.likes = likes;
        this.comments = comments;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (users.count() > 0) {
            return;
        }
        log.info("サンプルデータを投入します");

        User hana = user("hana@example.com", "はな");
        User taro = user("taro@example.com", "たろう");
        User yuki = user("yuki@example.com", "ゆき");

        Pet pochi = pet(hana, "ポチ", Species.DOG, "柴犬の男の子。ボールを追いかけるのが大好き。", "pochi", 2019, 5, 10);
        Pet mike = pet(hana, "ミケ", Species.CAT, "三毛猫の女の子。箱があると必ず入る。", "mike", 2020, 10, 3);
        Pet coco = pet(taro, "ココ", Species.DOG, "トイプードル。おふろはちょっと苦手。", "coco", 2021, 7, 22);
        Pet leo = pet(yuki, "レオ", Species.CAT, "黒猫。夜になると元気になる。", "leo", 2018, 12, 1);
        Pet pyon = pet(yuki, "ぴょん", Species.OTHER, "ネザーランドドワーフ（うさぎ）。にんじん命。", "pyon", 2022, 4, 15);

        follow(hana, coco);
        follow(hana, leo);
        follow(taro, pochi);
        follow(taro, mike);
        follow(taro, pyon);
        follow(yuki, pochi);
        follow(yuki, coco);

        Post p1 = post(pochi, "今日もボールあそび！ 何回でも投げてほしいワン", "seed-post-pochi-1.svg", 50);
        Post p2 = post(pochi, "桜の下をおさんぽしました🌸", "seed-post-pochi-2.svg", 6);
        Post p3 = post(mike, "この箱はわたしのもの", "seed-post-mike-1.svg", 30);
        Post p4 = post(mike, "ひなたぼっこ中。起こさないでください", "seed-post-mike-2.svg", 3);
        Post p5 = post(coco, "はじめてのドッグラン！ 走りまわって大満足", "seed-post-coco-1.svg", 40);
        Post p6 = post(coco, "おふろ……がんばりました", "seed-post-coco-2.svg", 10);
        Post p7 = post(leo, "夜のパトロール中", "seed-post-leo-1.svg", 26);
        Post p8 = post(leo, "ごはんの時間はまだですか", "seed-post-leo-2.svg", 1);
        Post p9 = post(pyon, "にんじん、いただきます", "seed-post-pyon-1.svg", 20);
        Post p10 = post(pyon, "おにわで四つ葉を探してます🍀", "seed-post-pyon-2.svg", 2);

        like(taro, p1);
        like(yuki, p1);
        like(taro, p2);
        like(taro, p3);
        like(hana, p5);
        like(yuki, p5);
        like(hana, p6);
        like(hana, p7);
        like(taro, p9);
        like(taro, p10);

        comment(taro, p1, "いい笑顔！");
        comment(yuki, p1, "ポチくん元気いっぱいですね");
        comment(taro, p3, "完全にフィットしてる笑");
        comment(hana, p5, "楽しそう！ 今度いっしょに行きたいです");
        comment(hana, p6, "えらい！");
        comment(taro, p10, "見つかるといいね");
        comment(yuki, p2, "きれいな桜ですね");
        comment(hana, p8, "もうすぐだよ〜");
        comment(hana, p4, "気持ちよさそう");
        comment(taro, p9, "いい食べっぷり");
    }

    private User user(String email, String displayName) {
        return users.save(new User(email, passwordEncoder.encode(PASSWORD), displayName));
    }

    private Pet pet(
            User owner, String name, Species species, String bio, String imageName, int year, int month, int day) {
        Pet pet = new Pet(owner, name, species);
        pet.setBio(bio);
        pet.setAvatarKey("seed-avatar-" + imageName + ".svg");
        pet.setBirthday(year, month, day);
        pet.setBirthdayPublic(true);
        return pets.save(pet);
    }

    private void follow(User user, Pet pet) {
        follows.save(new Follow(user, pet));
    }

    private Post post(Pet pet, String caption, String imageKey, int hoursAgo) {
        Post post = new Post(pet, caption, imageKey);
        post.setCreatedAt(Times.now().minus(Duration.ofHours(hoursAgo)));
        return posts.save(post);
    }

    private void like(User user, Post post) {
        likes.save(new Like(user, post));
    }

    private void comment(User user, Post post, String body) {
        comments.save(new Comment(user, post, body));
    }
}

-- 飼い主（ログインするユーザー）
CREATE TABLE users (
    id            BIGSERIAL PRIMARY KEY,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    display_name  VARCHAR(50)  NOT NULL,
    created_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- ペットのアカウント。1人の飼い主が複数のペットを持てる
CREATE TABLE pets (
    id              BIGSERIAL PRIMARY KEY,
    owner_id        BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name            VARCHAR(50)  NOT NULL,
    species         VARCHAR(20)  NOT NULL,
    bio             VARCHAR(500),
    avatar_key      VARCHAR(255),
    -- 誕生日。年は不明な場合があるので、年・月・日を別々に持つ
    birth_year      INTEGER,
    birth_month     INTEGER,
    birth_day       INTEGER,
    -- 誕生日をほかのユーザーに公開するか
    birthday_public BOOLEAN      NOT NULL DEFAULT TRUE,
    -- 亡くなったペットのメモリアルアカウントか
    memorial        BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    CONSTRAINT pets_birth_month_day CHECK (
        (birth_month IS NULL AND birth_day IS NULL AND birth_year IS NULL)
        OR (birth_month BETWEEN 1 AND 12 AND birth_day BETWEEN 1 AND 31)
    )
);
CREATE INDEX idx_pets_owner ON pets (owner_id);

-- ユーザーがペットをフォローする
CREATE TABLE follows (
    id          BIGSERIAL PRIMARY KEY,
    follower_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    pet_id      BIGINT NOT NULL REFERENCES pets (id) ON DELETE CASCADE,
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    CONSTRAINT uq_follows UNIQUE (follower_id, pet_id)
);
CREATE INDEX idx_follows_pet ON follows (pet_id);

-- ペットとしての投稿（写真＋ひとこと）
CREATE TABLE posts (
    id         BIGSERIAL PRIMARY KEY,
    pet_id     BIGINT       NOT NULL REFERENCES pets (id) ON DELETE CASCADE,
    caption    VARCHAR(1000),
    image_key  VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
CREATE INDEX idx_posts_pet_created ON posts (pet_id, created_at DESC);

CREATE TABLE likes (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    post_id    BIGINT NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    CONSTRAINT uq_likes UNIQUE (user_id, post_id)
);
CREATE INDEX idx_likes_post ON likes (post_id);

CREATE TABLE comments (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    post_id    BIGINT        NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
    body       VARCHAR(500)  NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
CREATE INDEX idx_comments_post ON comments (post_id, created_at);

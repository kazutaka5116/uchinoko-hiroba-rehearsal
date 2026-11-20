package jp.uchinoko.hiroba.image;

import jp.uchinoko.hiroba.common.Errors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * 画像の保存と読み出し。
 * <p>
 * アップロードされた画像は {@code app.upload-dir} に保存し、キー（ファイル名）で参照する。
 * キーが {@code seed-} で始まる画像は、サンプルデータ用にクラスパスの {@code seed-images/} から読む。
 */
@Component
public class ImageStorage {

    private static final Map<String, String> EXTENSIONS = Map.of(
            "image/jpeg", "jpg",
            "image/png", "png",
            "image/gif", "gif",
            "image/webp", "webp");

    private static final Pattern SAFE_KEY = Pattern.compile("[A-Za-z0-9][A-Za-z0-9._-]*");
    private static final String SEED_PREFIX = "seed-";

    private final Path uploadDir;

    public ImageStorage(@Value("${app.upload-dir}") String uploadDir) {
        this.uploadDir = Path.of(uploadDir).toAbsolutePath().normalize();
    }

    /** 画像を保存し、キーを返す。 */
    public String save(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw Errors.badRequest("画像を選んでください");
        }
        String ext = EXTENSIONS.get(file.getContentType());
        if (ext == null) {
            throw Errors.badRequest("JPEG・PNG・GIF・WebP の画像を選んでください");
        }
        String key = UUID.randomUUID() + "." + ext;
        try (InputStream in = file.getInputStream()) {
            Files.createDirectories(uploadDir);
            Files.copy(in, uploadDir.resolve(key), StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return key;
    }

    public Optional<Resource> load(String key) {
        if (key == null || !SAFE_KEY.matcher(key).matches()) {
            return Optional.empty();
        }
        Resource resource = key.startsWith(SEED_PREFIX)
                ? new ClassPathResource("seed-images/" + key)
                : new FileSystemResource(uploadDir.resolve(key));
        return resource.exists() ? Optional.of(resource) : Optional.empty();
    }

    /** 画像のキーを、ブラウザから参照できる URL にする。 */
    public static String url(String key) {
        return key == null ? null : "/api/images/" + key;
    }
}

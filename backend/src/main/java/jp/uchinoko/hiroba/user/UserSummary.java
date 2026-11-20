package jp.uchinoko.hiroba.user;

public record UserSummary(Long id, String displayName) {

    public static UserSummary from(User user) {
        return new UserSummary(user.getId(), user.getDisplayName());
    }
}

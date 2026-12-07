package kosenclub;

final class HttpFailure extends RuntimeException {
    @java.io.Serial private static final long serialVersionUID = 1L;
    private final int status;

    HttpFailure(int status, String message) {
        super(message);
        this.status = status;
    }

    int status() { return status; }
}

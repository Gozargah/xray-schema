### WARNING

`concurrency` is deprecated. Use `maxInnerConns` instead.

The maximum number of concurrent streams allowed per underlying connection; `0` disables mux. When all active mux connections have reached their concurrency limit, a new stream will open a new underlying connection.

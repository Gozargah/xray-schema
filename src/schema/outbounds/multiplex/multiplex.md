Multiplex allows multiplexing multiple proxy requests over a single underlying connection. This is a client-only configuration; the server automatically recognizes client requests without requiring any extra configuration.

Do not confuse or use this together with multiplexing built into the transport layer. For example, using this feature with gRPC causes Xray to treat different gRPC streams on the same TCP connection as separate underlying connections, resulting in double multiplexing and degraded performance.

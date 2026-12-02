### WARNING

This legacy `mux` outbound option is deprecated. Use `multiplex` in VLESS or VMess outbound settings instead.

The Mux function distributes data from multiple TCP connections over a single TCP connection. For implementation details, see [Mux.Cool](https://xtls.github.io/en/development/protocols/muxcool.html). Mux is designed to reduce TCP handshake latency, not to increase connection throughput. Using Mux for watching videos, downloading, or speed testing usually has a negative effect. Mux only needs to be enabled on the client side; the server side adapts automatically. The second use of Mux is to distribute multiple UDP connections, i.e., XUDP. This also allows proxy protocols that do not natively support UDP, such as [HTTP](https://xtls.github.io/en/config/outbounds/http.html), to proxy UDP traffic indirectly.

`MuxObject` corresponds to the `mux` item in `OutboundObject`.

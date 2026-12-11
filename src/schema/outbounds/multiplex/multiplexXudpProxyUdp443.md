Controls traffic to UDP port 443 (such as QUIC) when Multiplex is active.

- `reject` (default) drops the traffic.
- `allow` multiplexes it like other UDP traffic.
- `skip` bypasses Multiplex and sends it through the same outbound.

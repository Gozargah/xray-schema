Uses DNS queries to transmit data, similar to DNSTT. The client sends standard DNS queries carrying the payload to the resolvers in `resolvers`, which pass them on to the server as the name server of a domain in `domains`; the server answers with TXT, CNAME, A or AAAA records. Any DNS resolver can be used, over UDP, TCP or DoH, although the efficiency may be quite poor.

To use it, own a domain such as `example.com`: set an A record like `a.example.com` to the server IP and an NS record like `t.example.com` to `a.example.com`, then use `t.example.com` in `domains` on both sides, with the server listening on port 53. The host used for the A record must not be a subdomain of the host used for the NS record.

It only works with mKCP, as QUIC cannot be used; a TTI of 200 is recommended. Only the server needs its mKCP MTU set, to what one answer carries, as the client splits its packets over several queries. That depends on `edns0` and the record type, with CNAME between AAAA and TXT; set it for the smallest type the client uses, as a packet that does not fit the answer is dropped:

- When edns0 is 512: A 39, TXT 215, AAAA 117
- When edns0 is 1232: A 174, TXT 932, AAAA 492

For A and AAAA, it also depends on how many records the resolvers in between allow in one answer.

Each query uses a random one of the client's `names` and `types`. TXT, the client's default, carries the most per answer.

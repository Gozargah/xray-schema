On an outbound TCP connection, Xray first sends a PROXY protocol header containing the source IP address and port of the inbound connection. If the source address is unavailable, Xray uses the local address of the outbound connection.

When this mask is enabled on an inbound, Xray requires the peer to send a PROXY protocol header and replaces the remote address with the source address specified in the header.

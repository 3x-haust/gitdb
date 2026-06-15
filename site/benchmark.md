| Scenario | Previous writes/s | Current writes/s | Change | Write ms change | Join ms change |
| --- | ---: | ---: | ---: | ---: | ---: |
| local plaintext transaction batch | 173.14 | 237.63 | +37.25% | +27.14% | +92.57% |
| local encrypted transaction batch | 328.09 | 121.98 | -62.82% | -168.96% | +83.39% |
| table indexed equality lookup | 46.49 | 220.26 | +373.79% | +78.89% | +86.37% |

| Mode | Operation | Data rows | Rows returned/changed | Time ms |
| --- | --- | ---: | ---: | ---: |
| github plaintext | insert rows to GitHub | 25 | 25 | 4819.20 |
| github plaintext | select one team's rows from GitHub | 25 | 3 | 2502.74 |
| github plaintext | join rows after GitHub read | 25 | 25 | 2598.04 |
| github plaintext | delete one team's rows on GitHub | 25 | 3 | 7359.05 |
| github encrypted | insert rows to GitHub | 25 | 25 | 2478.51 |
| github encrypted | select one team's rows from GitHub | 25 | 3 | 12698.05 |
| github encrypted | join rows after GitHub read | 25 | 25 | 12338.65 |
| github encrypted | delete one team's rows on GitHub | 25 | 3 | 14208.38 |
| plaintext | insert rows in one transaction | 250 | 250 | 1048.42 |
| plaintext | select one team's rows | 250 | 25 | 0.63 |
| plaintext | join people to teams | 250 | 250 | 1.87 |
| plaintext | delete one team's rows | 250 | 25 | 26.65 |
| encrypted | insert rows in one transaction | 250 | 250 | 2398.01 |
| encrypted | select one team's rows | 250 | 25 | 0.48 |
| encrypted | join people to teams | 250 | 250 | 0.72 |
| encrypted | delete one team's rows | 250 | 25 | 21.54 |

Runtime: v24.11.0 on darwin/arm64; repeat=1, warmup=0

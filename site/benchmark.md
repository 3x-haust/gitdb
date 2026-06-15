| Scenario | Previous writes/s | Current writes/s | Change | Write ms change | Join ms change |
| --- | ---: | ---: | ---: | ---: | ---: |
| local plaintext transaction batch | 173.14 | 204.38 | +18.04% | +15.28% | +82.53% |
| local encrypted transaction batch | 328.09 | 111.90 | -65.89% | -193.19% | +51.45% |
| table indexed equality lookup | 46.49 | 256.93 | +452.65% | +81.90% | +86.23% |

| Mode | Operation | Data rows | Rows returned/changed | Time ms |
| --- | --- | ---: | ---: | ---: |
| plaintext | insert rows in one transaction | 250 | 250 | 932.04 |
| plaintext | select one team's rows | 250 | 25 | 0.19 |
| plaintext | join people to teams | 250 | 250 | 2.19 |
| plaintext | delete one team's rows | 250 | 25 | 25.67 |
| encrypted | insert rows in one transaction | 250 | 250 | 2257.36 |
| encrypted | select one team's rows | 250 | 25 | 0.07 |
| encrypted | join people to teams | 250 | 250 | 1.01 |
| encrypted | delete one team's rows | 250 | 25 | 28.08 |

Runtime: v24.11.0 on darwin/arm64; repeat=1, warmup=0

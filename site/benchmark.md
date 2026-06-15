| Scenario | Previous writes/s | Current writes/s | Change | Write ms change | Join ms change |
| --- | ---: | ---: | ---: | ---: | ---: |
| local plaintext transaction batch | 173.14 | 173.77 | +0.36% | +0.36% | +83.37% |
| local encrypted transaction batch | 328.09 | 115.03 | -64.94% | -185.23% | +83.04% |
| orm indexed equality lookup | 46.49 | 271.70 | +484.44% | +82.89% | +93.88% |

Runtime: v24.11.0 on darwin/arm64; repeat=1, warmup=0

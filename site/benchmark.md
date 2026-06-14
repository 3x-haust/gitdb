| Scenario | Previous writes/s | Current writes/s | Change | Write ms change | Join ms change |
| --- | ---: | ---: | ---: | ---: | ---: |
| local plaintext transaction batch | 173.14 | 159.26 | -8.02% | -8.72% | +73.40% |
| local encrypted transaction batch | 328.09 | 120.94 | -63.14% | -171.28% | +83.92% |
| orm indexed equality lookup | 46.49 | 178.02 | +282.91% | +73.88% | +91.82% |

Runtime: v24.11.0 on darwin/arm64; repeat=1, warmup=0

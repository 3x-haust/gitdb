| Scenario | Previous writes/s | Current writes/s | Change | Write ms change | Join ms change |
| --- | ---: | ---: | ---: | ---: | ---: |
| local plaintext transaction batch | 173.14 | 220.06 | +27.10% | +21.32% | +72.89% |
| local encrypted transaction batch | 328.09 | 104.64 | -68.11% | -213.54% | +76.14% |
| table indexed equality lookup | 46.49 | 246.24 | +429.66% | +81.12% | +95.35% |

Runtime: v24.11.0 on darwin/arm64; repeat=1, warmup=0

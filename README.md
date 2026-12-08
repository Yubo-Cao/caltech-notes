# Caltech Notes

LaTeX sources and PDF build scripts for Caltech course notes and problem sets.

## Courses

### EE 44 — Deterministic Analysis of Systems and Circuits (`ee44/`)

13-chapter self-study textbook and worked problem workbook covering resistive networks, nodal/mesh analysis, linearity & Thévenin/Norton equivalents, op amps, diodes, convolution, first-order & higher-order dynamics, Laplace transforms, phasors/frequency response/Bode plots/filters, AC power, Fourier series, and Fourier transforms & sampling.

| Chapter | File | Topic |
| --- | --- | --- |
| Ch 01 | `ee44-ch01-basics.pdf` | 电路的基本量和基本定律 |
| Ch 02 | `ee44-ch02-nodal-mesh.pdf` | 节点电压法和网孔电流法 |
| Ch 03 | `ee44-ch03-linearity.pdf` | 线性、叠加和等效电路 |
| Ch 04 | `ee44-ch04-opamps.pdf` | 运算放大器 op amp |
| Ch 05 | `ee44-ch05-diodes.pdf` | 二极管电路 |
| Ch 06 | `ee44-ch06-convolution.pdf` | 奇异函数、冲激响应和卷积 |
| Ch 07 | `ee44-ch07-first-order.pdf` | 电容、电感和一阶电路 |
| Ch 08 | `ee44-ch08-operators.pdf` | 算子法、高阶电路和稳定性 |
| Ch 09 | `ee44-ch09-laplace.pdf` | Laplace 变换 |
| Ch 10 | `ee44-ch10-frequency-response.pdf` | 相量、频率响应、Bode 图和滤波器 |
| Ch 11 | `ee44-ch11-power.pdf` | 交流功率和复功率 |
| Ch 12 | `ee44-ch12-fourier-series.pdf` | Fourier series |
| Ch 13 | `ee44-ch13-fourier-transform.pdf` | Fourier transform 和采样 |

## Building PDFs

Requires TeX Live with `xelatex`, `ctex`, `circuitikz`, `pgfplots`, and `tcolorbox`.

```bash
# Build full book + all 13 standalone per-chapter PDFs into dist/ee44/
node scripts/build.mjs ee44

# Build only a single chapter (e.g., chapter 03)
node scripts/build.mjs ee44 --only 03

# Build only the full book PDF
node scripts/build.mjs ee44 --full-only

# Build only per-chapter PDFs (optionally reusing an existing book.aux for cross-chapter refs)
node scripts/build.mjs ee44 --chapters-only [--book-aux path/to/book.aux]
```

Prebuilt full-book and per-chapter PDFs are published under **GitHub Releases**.

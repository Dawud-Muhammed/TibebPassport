# Mobile performance

On 28 November 2026, Lighthouse 13.6.0 audited an optimized Next.js production build in Chromium 155. Each route had three fresh runs on localhost with the default simulated mobile network and CPU settings. The scarf route served the actual staged sample story and a live Devnet lookup. It had no confirmed asset. These measurements describe this machine.

| Page | Performance runs | Median | Accessibility¹ | Best practices¹ | SEO¹ | Median LCP | Median blocking time |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 77, 90, 89 | 89 | 100 | 100 | 100 | 2.49 s | 402 ms |
| Shop | 90, 88, 90 | 90 | 100 | 100 | 100 | 2.19 s | 370 ms |
| Sample passport | 89, 82, 83 | 83 | 100 | 100 | 100 | 2.67 s | 556 ms |

¹ Lowest score across the three runs. All three pages scored 100 for accessibility, best practices and SEO. The default mobile performance score fell below the required 95. Lighthouse flagged the host CPU on the slower runs. The principal remaining cost is browser main-thread work during initial Next.js hydration. The pictures that determined LCP were discoverable in the HTML, fetched eagerly at high priority, and kept space reserved.

The 9,256-byte scarf illustration is shared across the sample pages. The English shell’s Ethiopic font subset is 12,748 bytes. The full 198,324-byte typeface serves Amharic content and additional characters. The change saved 185,576 font bytes on the English shell. Uploaded photographs are converted to WebP and capped at 150,000 bytes.

To reproduce, run `pnpm build` and `pnpm start`. Use the system Chrome or Chromium executable through `CHROME_PATH` if needed. Run the following command for each page three times, substituting the local address for `PAGE_URL`. The sample passport URL is available from `/demo` after seeding.

```sh
pnpm dlx lighthouse@13.6.0 PAGE_URL --only-categories=performance,accessibility,best-practices,seo --output=json --output-path=./lighthouse-result.json --chrome-flags="--headless"
```

The performance score is hardware-sensitive. [Lighthouse scoring](https://developer.chrome.com/docs/lighthouse/performance/performance-scoring) · [CPU and network simulation](https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md)

The production Pixel browser measured 154,099 bytes of initial JavaScript gzip, including inline data, on the full staged passport. The missing passport used 152,652 bytes. Both met the 170,000-byte limit. Neither page downloaded the browser wallet adapter.

## Hosted measurements

On 28 November 2026, Lighthouse 13.6.0 loaded the public home and shop pages over HTTPS using Chromium’s default simulated mobile settings. The table lists one successful HTTP 200 observation per route and deployment, separate from the three-run local medians above. Lighthouse flagged the measurement machine’s slower CPU. Chrome showed a network interstitial on the first permanent shop request. The repeat loaded the shop and produced the reported score.

| Deployment and page | Performance | Accessibility | Best practices | SEO | FCP | LCP | Total blocking time | CLS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Temporary home · 06:22 UTC | 73 | 100 | 100 | 100 | 1.2 s | 2.0 s | 1,410 ms | 0 |
| Temporary shop · 06:22 UTC | 75 | 100 | 100 | 100 | 2.1 s | 2.5 s | 600 ms | 0 |
| Permanent home · 06:36 UTC | 78 | 100 | 100 | 100 | 1.3 s | 1.9 s | 726 ms | 0 |
| Permanent shop · 06:37 UTC | 85 | 100 | 100 | 100 | 1.5 s | 1.7 s | 548 ms | 0 |

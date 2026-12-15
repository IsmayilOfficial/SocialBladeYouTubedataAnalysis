export interface NotebookCellPreset {
  cellNumber: number;
  executionCount: number | null;
  source: string;
  description: string;
}

export const ORIGINAL_NOTEBOOK_CELLS: NotebookCellPreset[] = [
  {
    cellNumber: 1,
    executionCount: 22,
    source: `import pandas as pd\nimport requests\nfrom bs4 import BeautifulSoup`,
    description: 'Import data analysis (pandas), HTTP client (requests), and HTML parser (BeautifulSoup).',
  },
  {
    cellNumber: 2,
    executionCount: 29,
    source: `url= "https://socialblade.com/youtube/"`,
    description: 'Define the target SocialBlade YouTube rankings URL.',
  },
  {
    cellNumber: 3,
    executionCount: 30,
    source: `html= requests.get(url)`,
    description: 'Send HTTP GET request to fetch the target page HTML.',
  },
  {
    cellNumber: 4,
    executionCount: 31,
    source: `print(html.text)`,
    description: 'Print raw response HTML (originally returned Cloudflare Error 1020 Access Denied).',
  },
];

export const ORIGINAL_CAPTURED_HTML = `<!DOCTYPE html>
<!--[if lt IE 7]> <html class="no-js ie6 oldie" lang="en-US"> <![endif]-->
<!--[if IE 7]>    <html class="no-js ie7 oldie" lang="en-US"> <![endif]-->
<!--[if IE 8]>    <html class="no-js ie8 oldie" lang="en-US"> <![endif]-->
<!--[if gt IE 8]><!--> <html class="no-js" lang="en-US"> <!--<![endif]-->
<head>
<title>Access denied | socialblade.com used Cloudflare to restrict access</title>
<meta charset="UTF-8" />
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
<meta http-equiv="X-UA-Compatible" content="IE=Edge,chrome=1" />
<meta name="robots" content="noindex, nofollow" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1" />
<link rel="stylesheet" id="cf_styles-css" href="/cdn-cgi/styles/cf.errors.css" type="text/css" media="screen,projection" />
<!--[if lt IE 9]><link rel="stylesheet" id='cf_styles-ie-css' href="/cdn-cgi/styles/cf.errors.ie.css" type="text/css" media="screen,projection" /><![endif]-->
<style type="text/css">body{margin:0;padding:0}</style>

<!--[if gte IE 10]><!--><script type="text/javascript" src="/cdn-cgi/scripts/zepto.min.js"></script><!--<![endif]-->
<!--[if gte IE 10]><!--><script type="text/javascript" src="/cdn-cgi/scripts/cf.common.js"></script><!--<![endif]-->

</head>
<body>
  <div id="cf-wrapper">
    <div class="cf-alert cf-alert-error cf-cookie-error" id="cookie-alert" data-translate="enable_cookies">Please enable cookies.</div>
    <div id="cf-error-details" class="cf-error-details-wrapper">
      <div class="cf-wrapper cf-header cf-error-overview">
        <h1>
          <span class="cf-error-type" data-translate="error">Error</span>
          <span class="cf-error-code">1020</span>
          <small class="heading-ray-id">Ray ID: 58a2a77b3b8527a2 &bull; 2020-04-26 19:19:14 UTC</small>
        </h1>
        <h2 class="cf-subheadline">Access denied</h2>
      </div><!-- /.header -->

      <section></section><!-- spacer -->

      <div class="cf-section cf-wrapper">
        <div class="cf-columns two">
          <div class="cf-column">
            <h2 data-translate="what_happened">What happened?</h2>
            <p>This website is using a security service to protect itself from online attacks.</p>
          </div>
        </div>
      </div><!-- /.section -->

      <div class="cf-error-footer cf-wrapper">
  <p>
    <span class="cf-footer-item">Cloudflare Ray ID: <strong>58a2a77b3b8527a2</strong></span>
    <span class="cf-footer-separator">&bull;</span>
    <span class="cf-footer-item"><span>Your IP</span>: 193.40.13.170</span>
    <span class="cf-footer-separator">&bull;</span>
    <span class="cf-footer-item"><span>Performance &amp; security by</span> <a href="https://www.cloudflare.com/5xx-error-landing?utm_source=error_footer" id="brand_link" target="_blank">Cloudflare</a></span>
  </p>
</div><!-- /.error-footer -->

    </div><!-- /#cf-error-details -->
  </div><!-- /#cf-wrapper -->

  <script type="text/javascript">
  window._cf_translation = {};
</script>

</body>
</html>`;

export const SAMPLE_YOUTUBE_RANKINGS_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Top 10 YouTube Channels - SocialBlade Style Sample</title>
  <meta name="description" content="Sample SocialBlade YouTube channel rankings HTML table for BeautifulSoup/Pandas table extraction." />
</head>
<body>
  <h1>Top 10 Most Subscribed YouTube Channels (Sample HTML Snapshot)</h1>
  <p>Use this HTML sample to test BeautifulSoup-style table extraction when live scraping is blocked by Cloudflare.</p>
  <table id="youtube-top-channels">
    <thead>
      <tr>
        <th>Rank</th>
        <th>Grade</th>
        <th>Channel</th>
        <th>Uploads</th>
        <th>Subscribers</th>
        <th>Video Views</th>
      </tr>
    </thead>
    <tbody>
      <tr><td>1</td><td>A++</td><td><a href="https://socialblade.com/youtube/c/tseries">T-Series</a></td><td>21,840</td><td>276M</td><td>269,500,000,000</td></tr>
      <tr><td>2</td><td>A++</td><td><a href="https://socialblade.com/youtube/c/mrbeast">MrBeast</a></td><td>821</td><td>321M</td><td>61,400,000,000</td></tr>
      <tr><td>3</td><td>A++</td><td><a href="https://socialblade.com/youtube/c/cocomelon">Cocomelon - Nursery Rhymes</a></td><td>1,280</td><td>184M</td><td>189,200,000,000</td></tr>
      <tr><td>4</td><td>A+</td><td><a href="https://socialblade.com/youtube/c/setindia">SET India</a></td><td>146,300</td><td>178M</td><td>171,100,000,000</td></tr>
      <tr><td>5</td><td>A+</td><td><a href="https://socialblade.com/youtube/c/kidsdianashow">Kids Diana Show</a></td><td>1,260</td><td>126M</td><td>107,400,000,000</td></tr>
    </tbody>
  </table>
</body>
</html>`;

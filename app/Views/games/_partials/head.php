<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<?php if (! empty($noindex)): ?>
<meta name="robots" content="noindex, nofollow">
<?php endif; ?>
<title><?= esc((string) ($title ?? 'Combinatron')) ?></title>
<link rel="stylesheet" href="<?= esc(asset_v('assets/vendor/bootstrap/bootstrap.min.css')) ?>">
<link rel="stylesheet" href="<?= esc(asset_v('assets/css/app.css')) ?>">

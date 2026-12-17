<?php
/**
 * Plugin Name: Receptionist.host
 * Description: Affiche la réceptionniste virtuelle configurée sur receptionist.host.
 * Version: 0.1.0
 * License: GPL-2.0-or-later
 */
defined('ABSPATH') || exit;

add_action('admin_init', function () {
    register_setting('rh_options', 'rh_site_id', [
        'type' => 'string',
        'sanitize_callback' => function ($value) {
            return is_string($value) && preg_match('/^[a-f0-9]{24}$/D', trim($value)) ? trim($value) : '';
        },
    ]);
});

add_action('admin_menu', function () {
    add_options_page('Receptionist.host', 'Receptionist.host', 'manage_options', 'receptionist-host', function () {
        if (!current_user_can('manage_options')) return;
        ?>
        <div class="wrap">
            <h1>Receptionist.host</h1>
            <p>Ce service charge un script distant et transmet les questions des visiteurs à
            <a href="https://receptionist.host/confidentialite">Receptionist.host</a>.
            Laissez le champ vide pour désactiver le widget.</p>
            <form method="post" action="options.php">
                <?php settings_fields('rh_options'); ?>
                <label for="rh_site_id">Identifiant du site</label>
                <input id="rh_site_id" name="rh_site_id" pattern="[0-9a-f]{24}" class="regular-text"
                       value="<?php echo esc_attr(get_option('rh_site_id', '')); ?>">
                <?php submit_button(); ?>
            </form>
        </div>
        <?php
    });
});

add_action('wp_footer', function () {
    $id = get_option('rh_site_id', '');
    if (is_string($id) && preg_match('/^[a-f0-9]{24}$/D', $id)) {
        printf('<script src="https://receptionist.host/widget.js" data-site-id="%s" defer></script>', esc_attr($id));
    }
});


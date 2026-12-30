// Android meldet das Installieren oft, bevor die Welt geladen ist. Darum hier merken.
addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.installFrage = e; dispatchEvent(new Event('installfrage')); });

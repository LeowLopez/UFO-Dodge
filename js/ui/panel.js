/*
 * The game guide exists once in the document: a sidebar on wide screens, a
 * dialog behind the menu button on phones.
 */

export function createPanel({ guide, sidebar, dialog, openButton, onOpen }) {
    // Same query as the sidebar rules in styles.css.
    const wide = matchMedia('(min-width: 900px) and (min-height: 540px)');
    const dialogBody = dialog.querySelector('.menu-body');

    function dock() {
        if (wide.matches) {
            if (dialog.open) dialog.close();
            sidebar.append(guide);
        } else {
            dialogBody.append(guide);
        }
    }

    wide.addEventListener('change', dock);
    dock();

    openButton.addEventListener('click', () => {
        onOpen();
        dialog.showModal();
    });
    // A tap on the dimmed backdrop lands on the dialog element itself.
    dialog.addEventListener('click', (event) => {
        if (event.target === dialog) dialog.close();
    });

    return {
        get isOpen() {
            return dialog.open;
        }
    };
}

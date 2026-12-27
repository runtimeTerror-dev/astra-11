Everything in this folder is served as it is, beside the page. Files ending in .md are not.

    craft/      the fighter: meshes, joints and the sheets of its skin
    jets/       the cells of the flames
    sound/      recordings, one folder per pack, and the list of all of them
    test/       small files the tests load

Source code asks for a file by its path in here: `load('sound/idle.ogg')` from `src/base/assets.js`. `npm run check` finds names that are not there. Write down for every file where it is from and under which licence, in SOURCES.md in its folder.

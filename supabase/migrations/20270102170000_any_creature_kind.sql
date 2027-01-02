-- New kingdoms bring new kinds of creature (amphibian, arachnid, crustacean ...). The server only cares whether one is a hybrid.
alter table game.creatures drop constraint creatures_kind_check, add constraint creatures_kind_check check (kind ~ '^[a-z][a-z-]{1,30}$');

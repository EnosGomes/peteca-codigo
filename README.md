# Peteca

A bolinha de gude de São Luís, em 3D no navegador. Modos Triângulo, Borroca e Cai.

Abrir com um servidor simples: `python3 -m http.server`. Não precisa montar nada.

- `js/regras.js`: regras, física e bots, sem tela. `node testes/simula.mjs` joga centenas de partidas.
- `js/mundo.js`: cenário, petecas, crianças e câmera (three.js).
- `js/jogo.js`: turnos na tela, menus e avisos.
- `js/controles.js`, `js/som.js`, `js/replay.js`, `js/cofre.js` (loja), `js/save.js` (personagem).

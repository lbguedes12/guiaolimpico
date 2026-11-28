import { rotulosPremiacao } from './galeria-campos.js';

export function configurarGaleria(apiAdmin) {
  const $ = id => document.getElementById('adminGal' + id);
  const tela = document.getElementById('adminGaleria');
  const api = (rota, ...args) => apiAdmin('galeria/' + rota, ...args);
  const seletorOlimpiada = $('Olimpiada');
  const seletorEdicao = $('Edicao');
  const dialogo = $('Editor');
  const form = $('Form');
  const csvDialogo = $('Importacao');
  const csvForm = $('CsvForm');
  const publicacao = $('Publicacao');
  const selecionados = new Set();
  let registros = [], atual, csvPronto, idsPublicacao;
  let navegacao = 0;
  let ocupado = false;

  function elemento(tag, texto = '') {
    const item = document.createElement(tag);
    item.textContent = texto;
    return item;
  }

  const valorOlimpiada = () => Number(seletorOlimpiada.value);
  const valorEdicao = () => Number(seletorEdicao.value);
  const contexto = () => seletorOlimpiada.selectedOptions[0].textContent + ' · ' + seletorEdicao.selectedOptions[0].textContent;

  function opcoes(select, itens, valor, placeholder) {
    select.replaceChildren(new Option(placeholder, ''), ...itens.map(([id, rotulo]) => new Option(rotulo, id)));
    select.value = itens.some(([id]) => id === valor) ? valor : '';
    select.disabled = !itens.length;
  }

  function estadoBotoes() {
    $('EditarOlimpiada').disabled = !valorOlimpiada();
    $('NovaEdicao').disabled = !valorOlimpiada();
    $('EditarEdicao').disabled = !valorEdicao();
    $('Publicar').disabled = !selecionados.size;
    $('Publicar').textContent = selecionados.size ? 'Revisar publicação (' + selecionados.size + ')' : 'Revisar publicação';
    $('Selecionar').disabled = !registros.some(r => !r.publicado);
  }

  function render() {
    const lis = registros.map(r => {
      const li = elemento('li');
      const resumo = elemento('div');
      resumo.append(elemento('strong', r.nome), elemento('small', [rotulosPremiacao[r.premiacao], r.complemento].filter(Boolean).join(' · ')));
      const estado = elemento('span', r.publicado ? 'Publicado' : 'Rascunho');
      estado.className = 'estado' + (r.publicado ? ' publico' : '');
      const selecionar = elemento('label');
      selecionar.className = 'admin-galeria-selecao';
      if (!r.publicado) {
        const marca = elemento('input');
        marca.type = 'checkbox';
        marca.checked = selecionados.has(r.id);
        marca.setAttribute('aria-label', 'Selecionar para publicar: ' + r.nome);
        marca.addEventListener('change', () => {
          if (marca.checked && selecionados.size >= 90) {
            marca.checked = false;
            $('Status').textContent = 'Publique até 90 registros por vez.';
            return;
          }
          if (marca.checked) selecionados.add(r.id);
          else selecionados.delete(r.id);
          estadoBotoes();
        });
        selecionar.append(marca);
      }
      const editar = elemento('button', 'Editar');
      editar.type = 'button';
      editar.setAttribute('aria-label', 'Editar premiação: ' + r.nome);
      editar.addEventListener('click', () => abrirEditor('premiacoes', r));
      li.append(resumo, estado, selecionar, editar);
      return li;
    });
    $('Lista').replaceChildren(...(lis.length ? lis : [Object.assign(elemento('li', 'Ainda não há premiadas nesta edição.'), { className: 'vazio' })]));
    estadoBotoes();
  }

  async function carregar({ olimpiada = valorOlimpiada(), edicao = valorEdicao(), mensagem = '' } = {}) {
    const token = ++navegacao;
    $('Status').textContent = 'Carregando Galeria…';
    $('Premiacoes').hidden = true;
    seletorOlimpiada.disabled = seletorEdicao.disabled = true;
    $('EditarOlimpiada').disabled = $('NovaEdicao').disabled = $('EditarEdicao').disabled = true;
    registros = [];
    selecionados.clear();
    try {
      const competicoes = await api('olimpiadas');
      if (token !== navegacao) return;
      opcoes(seletorOlimpiada, competicoes.map(o => [o.id, o.nome]), olimpiada, 'Selecione uma Olimpíada');
      const edicoes = valorOlimpiada() ? await api('edicoes?vinculo=' + valorOlimpiada()) : [];
      if (token !== navegacao) return;
      opcoes(seletorEdicao, edicoes.map(e => [e.id, String(e.ano)]), edicao, 'Selecione uma edição');
      const premios = valorEdicao() ? await api('premiacoes?vinculo=' + valorEdicao()) : [];
      if (token !== navegacao) return;
      registros = premios;
      $('Premiacoes').hidden = !valorEdicao();
      $('Status').textContent = mensagem || (!competicoes.length ? 'Cadastre a primeira Olimpíada.' :
        !valorOlimpiada() ? 'Selecione uma Olimpíada para consultar suas edições.' :
          !valorEdicao() ? 'Selecione ou cadastre uma edição.' :
            registros.length + (registros.length === 1 ? ' registro nesta edição.' : ' registros nesta edição.'));
      render();
    } catch (error) {
      if (token !== navegacao) return;
      $('Status').textContent = error.message;
      $('Premiacoes').hidden = true;
      seletorOlimpiada.disabled = !seletorOlimpiada.options.length;
      seletorEdicao.disabled = !seletorEdicao.options.length;
      estadoBotoes();
    }
  }

  function campo(rotulo, nome, { valor = '', tipo = 'text', obrigatorio = false, max, opcoes: alternativas } = {}) {
    const label = elemento('label', rotulo);
    const entrada = elemento(alternativas ? 'select' : 'input');
    entrada.name = nome;
    if (alternativas) entrada.append(...alternativas.map(([id, texto]) => new Option(texto, id)));
    else entrada.type = tipo;
    if (tipo === 'number') { entrada.min = 1900; entrada.max = 9999; }
    else if (max) entrada.maxLength = max;
    if (tipo === 'checkbox') {
      label.className = 'publicado';
      entrada.checked = Boolean(valor);
      label.prepend(entrada);
    } else {
      entrada.value = valor;
      entrada.required = obrigatorio;
      label.append(entrada);
    }
    return label;
  }

  function abrirEditor(entidade, r = null) {
    const nomes = { olimpiadas: 'Olimpíada', edicoes: 'edição', premiacoes: 'premiação' };
    atual = { entidade, r, olimpiada: valorOlimpiada(), edicao: valorEdicao() };
    $('EditorTitulo').textContent = (r ? 'Editar ' : 'Cadastrar ') + nomes[entidade];
    $('Contexto').textContent = entidade === 'premiacoes' ? contexto() : entidade === 'edicoes' ? seletorOlimpiada.selectedOptions[0].textContent : '';
    $('Contexto').hidden = entidade === 'olimpiadas';
    $('Erro').hidden = true;
    $('Excluir').hidden = !r;
    $('Exclusao').hidden = true;
    const campos = entidade === 'olimpiadas' ? [campo('Nome da Olimpíada', 'nome', { valor: r?.nome, obrigatorio: true, max: 160 })] :
      entidade === 'edicoes' ? [campo('Ano da edição', 'ano', { valor: r ? seletorEdicao.selectedOptions[0].textContent : '', tipo: 'number', obrigatorio: true })] :
        [
          campo('Nome da estudante', 'nome', { valor: r?.nome, obrigatorio: true, max: 160 }),
          campo('Premiação', 'premiacao', { valor: r?.premiacao, opcoes: [['', 'Selecione uma categoria'], ...Object.entries(rotulosPremiacao)], obrigatorio: true }),
          campo('Nível, modalidade ou categoria (opcional)', 'complemento', { valor: r?.complemento, max: 100 }),
          campo('Publicado no site', 'publicado', { valor: r?.publicado, tipo: 'checkbox' })
        ];
    $('Campos').replaceChildren(...campos);
    dialogo.showModal();
  }

  function bloquear(d, estado) {
    ocupado = estado;
    for (const b of d.querySelectorAll('button')) b.disabled = estado;
  }

  async function salvar(excluir = false) {
    if (ocupado) return;
    const { entidade, r, olimpiada, edicao } = atual;
    const path = entidade + (r ? '/' + r.id : '');
    const dados = Object.fromEntries(new FormData(form));
    if (entidade === 'premiacoes') { dados.edicao_id = edicao; dados.publicado = form.elements.publicado.checked; }
    if (entidade === 'edicoes') dados.olimpiada_id = olimpiada;
    bloquear(dialogo, true);
    try {
      const salvo = await api(path, excluir ? 'DELETE' : r ? 'PUT' : 'POST', excluir ? undefined : dados);
      if (tela.hidden) return;
      dialogo.close();
      await carregar({
        olimpiada: entidade === 'olimpiadas' ? (excluir ? 0 : salvo.id) : olimpiada,
        edicao: entidade === 'edicoes' ? (excluir ? 0 : salvo.id) : edicao,
        mensagem: excluir ? 'Registro excluído.' : 'Registro salvo.'
      });
    } catch (error) {
      if (!dialogo.open) return;
      $('Erro').textContent = error.message;
      $('Erro').hidden = false;
    } finally {
      bloquear(dialogo, false);
    }
  }

  function importar() {
    csvForm.reset();
    csvPronto = null;
    $('CsvContexto').textContent = contexto();
    $('CsvStatus').textContent = '';
    $('CsvLinhas').replaceChildren();
    $('CsvLinhas').hidden = true;
    $('ConfirmarCsv').hidden = true;
    csvDialogo.showModal();
  }

  function mostrarLinhas(rows) {
    const rotulos = { valido: 'Válido', invalido: 'Corrigir', duplicado: 'Duplicado' };
    const ordem = { invalido: 0, duplicado: 1, valido: 2 };
    $('CsvLinhas').replaceChildren(...rows.toSorted((a, b) => ordem[a.estado] - ordem[b.estado]).map(r => {
      const li = elemento('li');
      li.dataset.estado = r.estado;
      li.append(elemento('strong', 'Linha ' + r.linha + ' · ' + (r.nome || 'Nome ausente')));
      const dados = [rotulosPremiacao[r.premiacao] || r.premiacao, r.complemento, rotulos[r.estado], r.mensagem];
      li.append(elemento('small', dados.filter(Boolean).join(' · ')));
      return li;
    }));
    $('CsvLinhas').hidden = false;
  }

  async function processarCsv(confirmar) {
    if (ocupado) return;
    bloquear(csvDialogo, true);
    csvForm.elements.arquivo.disabled = true;
    $('CsvStatus').textContent = confirmar ? 'Importando registros válidos…' : 'Validando arquivo…';
    try {
      if (!confirmar) {
        csvPronto = null;
        $('ConfirmarCsv').hidden = true;
        $('CsvLinhas').hidden = true;
        const arquivo = csvForm.elements.arquivo.files[0];
        if (!arquivo || arquivo.size > 195000) throw new Error('Use um arquivo CSV de até 195 KB.');
        const csv = new TextDecoder('utf-8', { fatal: true }).decode(await arquivo.arrayBuffer());
        const dados = { edicao_id: valorEdicao(), csv };
        if (new TextEncoder().encode(JSON.stringify({ ...dados, confirmado: true })).length > 200000) {
          throw new Error('O arquivo é muito grande. Divida as linhas em dois arquivos.');
        }
        const previa = await api('previa', 'POST', dados);
        if (!csvDialogo.open) return;
        mostrarLinhas(previa.linhas);
        $('CsvStatus').textContent = previa.validos + (previa.validos === 1 ? ' válido, ' : ' válidos, ') +
          previa.invalidos + ' a corrigir e ' + previa.duplicados + (previa.duplicados === 1 ? ' duplicado.' : ' duplicados.');
        if (previa.validos) { csvPronto = dados; $('ConfirmarCsv').hidden = false; }
      } else if (csvPronto) {
        const resultado = await api('importar', 'POST', { ...csvPronto, confirmado: true });
        if (!csvDialogo.open) return;
        csvPronto = null;
        $('ConfirmarCsv').hidden = true;
        const mensagem = resultado.importados + ' importados como rascunho, ' + resultado.invalidos + ' inválidos e ' + resultado.duplicados + ' duplicados ignorados.';
        $('CsvStatus').textContent = mensagem;
        mostrarLinhas(resultado.linhas.filter(r => r.estado !== 'valido'));
        $('CsvLinhas').hidden = !resultado.invalidos && !resultado.duplicados;
        await carregar({ mensagem });
      }
    } catch (error) {
      if (csvDialogo.open) $('CsvStatus').textContent = error instanceof TypeError ? 'Salve o arquivo como CSV UTF-8 e tente novamente.' : error.message;
    } finally {
      csvForm.elements.arquivo.disabled = false;
      bloquear(csvDialogo, false);
    }
  }

  async function publicar() {
    if (ocupado || !idsPublicacao?.length) return;
    bloquear(publicacao, true);
    try {
      const { publicados } = await api('publicar', 'POST', { confirmado: true, edicao_id: valorEdicao(), ids: idsPublicacao });
      if (tela.hidden) return;
      publicacao.close();
      await carregar({ mensagem: publicados + (publicados === 1 ? ' premiação publicada.' : ' premiações publicadas.') });
    } catch (error) {
      $('PublicacaoStatus').textContent = error.message;
    } finally {
      bloquear(publicacao, false);
    }
  }

  seletorOlimpiada.addEventListener('change', () => carregar({ edicao: 0 }));
  seletorEdicao.addEventListener('change', () => carregar());
  $('NovaOlimpiada').onclick = () => abrirEditor('olimpiadas');
  $('EditarOlimpiada').onclick = () => abrirEditor('olimpiadas', { id: valorOlimpiada(), nome: seletorOlimpiada.selectedOptions[0].textContent });
  $('NovaEdicao').onclick = () => abrirEditor('edicoes');
  $('EditarEdicao').onclick = () => abrirEditor('edicoes', { id: valorEdicao() });
  $('NovaPremiacao').onclick = () => abrirEditor('premiacoes');
  $('Cancelar').onclick = () => dialogo.close();
  $('Excluir').onclick = () => {
    $('Exclusao').hidden = !$('Exclusao').hidden;
    if (!$('Exclusao').hidden) $('ConfirmarExclusao').focus();
  };
  $('ConfirmarExclusao').onclick = () => salvar(true);
  form.addEventListener('submit', e => { e.preventDefault(); salvar(); });
  $('Importar').onclick = importar;
  $('FecharCsv').onclick = () => csvDialogo.close();
  $('ConfirmarCsv').onclick = () => processarCsv(true);
  csvForm.addEventListener('submit', e => { e.preventDefault(); processarCsv(false); });
  csvForm.elements.arquivo.addEventListener('change', () => {
    csvPronto = null;
    $('ConfirmarCsv').hidden = true;
    $('CsvStatus').textContent = '';
    $('CsvLinhas').hidden = true;
  });
  $('Selecionar').onclick = () => {
    selecionados.clear();
    for (const r of registros.filter(r => !r.publicado).slice(0, 90)) selecionados.add(r.id);
    render();
    $('Publicar').focus();
  };
  $('Publicar').onclick = () => {
    idsPublicacao = [...selecionados];
    $('PublicacaoContexto').textContent = contexto();
    $('PublicacaoStatus').textContent = '';
    $('PublicacaoLista').replaceChildren(...registros.filter(r => selecionados.has(r.id)).map(r =>
      elemento('li', [r.nome, rotulosPremiacao[r.premiacao], r.complemento].filter(Boolean).join(' · '))));
    publicacao.showModal();
  };
  $('CancelarPublicacao').onclick = () => publicacao.close();
  $('ConfirmarPublicacao').onclick = publicar;
  for (const d of [dialogo, csvDialogo, publicacao]) {
    d.addEventListener('cancel', e => { if (ocupado) e.preventDefault(); });
  }

  return {
    abrir() { tela.hidden = false; return carregar(); },
    fechar() {
      if (tela.hidden) return;
      ++navegacao;
      tela.hidden = true;
      registros = [];
      selecionados.clear();
      csvPronto = null;
      idsPublicacao = null;
      $('Lista').replaceChildren();
      $('CsvLinhas').replaceChildren();
      $('PublicacaoLista').replaceChildren();
      $('Campos').replaceChildren();
      for (const d of [dialogo, csvDialogo, publicacao]) if (d.open) d.close();
    }
  };
}

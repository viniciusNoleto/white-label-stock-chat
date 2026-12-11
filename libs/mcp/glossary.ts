import 'server-only';

export const STOCK_GLOSSARY = `Glossário do estoque:
- Produto: o que se cadastra (ex.: Bolo de cenoura). Tem unidade, validade em dias (shelf_life_days), categorias e receita (components).
- Atômico (is_atomic=true): cada unidade vira um item com código próprio (BOLO-0001). Granel (false): um lote com quantidade decimal (kg, litro).
- Item / lote: o que está fisicamente no estoque, com data de produção, validade e armazenamento.
- Armazenamento: local físico (freezer, vitrine, prateleira). Unidade: unidade de medida (kg, un). Categoria: etiqueta colorida de produtos.
- Entrada (compra, recebimento): stock_entry, com todos os produtos numa chamada só. Produção: items_create com consume_components=true (tira os componentes do estoque, FEFO).
- FEFO: o que vence primeiro sai primeiro. Nunca sai item vencido.
- Reservado: quantidade presa num pacote de entrega pendente. Livre = estoque − reservado − vencido.
- Pacote de entrega: separa produtos para um destinatário (reserva); entregar tira do estoque e é irreversível.
- Baixa (write-off): tira um item do estoque com motivo expired, damaged, lost ou other.
- Movimentações: histórico de tudo (entry, production, consumption, adjustment, transfer, delivery, write_off).
- Quantidades de produtos diferentes nunca se somam (unidades diferentes).`;

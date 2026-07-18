
create database restaurante;
use restaurante;

create table cliente(
id_cliente int primary key auto_increment,
nome_cliente varchar(100) not null,
telefone varchar(20) 
);


create table prato(
id_prato int primary key auto_increment,
nome_prato varchar(100) not null,
preco_prato decimal(10, 2) not null,
categoria varchar(100) not null
);

ALTER TABLE prato ADD estoque INT NOT NULL DEFAULT 0;
create table mesa(
id_mesa int primary key auto_increment,
numero_mesa int not null,
capacidade int not null,
status varchar(20)
);

create table pedido(
id_pedido int primary key auto_increment,
id_cliente int not null,
id_mesa int not null,
data_pedido date not null,
status varchar(20) not null,

foreign key (id_cliente) references cliente(id_cliente),
foreign key (id_mesa) references mesa(id_mesa)
);

create table item_pedido(
id_item int primary key auto_increment,
id_pedido int not null,
id_prato int not null,
quantidade int not null,

foreign key (id_pedido) references pedido(id_pedido),
foreign key (id_prato) references prato(id_prato)
);

create table funcionario(
id_funcionario int primary key auto_increment,
nome_funcionario varchar(100) not null,
cargo varchar(100) not null,
telefone varchar(20) not null,
data_contratacao date not null,
salario decimal(10, 2) not null
);

create table despesa(
id_despesa int primary key auto_increment,
descricao varchar(100) not null,
valor decimal(10,2) not null,
 data_despesa date not null
);

alter table pedido add id_funcionario int;
alter table cliente add column data_nascimento date;

alter table pedido 
add constraint fk_funcionario 
foreign key (id_funcionario) references funcionario(id_funcionario);

alter table cliente 
modify telefone varchar(20) not null;

insert into cliente (nome_cliente, telefone) values
('João Silva', '61999990001'),
('Maria Souza', '61999990002'),
('Pedro Santos', '61999990003'),
('Ana Oliveira', '61999990004');

insert into prato (nome_prato, preco_prato, categoria) values
('Pizza Calabresa', 45.00, 'Pizza'),
('Hambúrguer Artesanal', 32.50, 'Lanche'),
('Lasanha', 38.00, 'Prato Principal'),
('Refrigerante', 6.50, 'Bebida'),
('Suco Natural', 8.00, 'Bebida'),
('Pudim', 12.00, 'Sobremesa');

insert into mesa (numero_mesa, capacidade, status) values
(1, 4, 'livre'),
(2, 2, 'ocupada'),
(3, 6, 'livre'),
(4, 4, 'ocupada');

insert into funcionario (nome_funcionario, cargo, telefone, data_contratacao, salario) values
('Carlos Lima', 'Garçom', '61988880001', '2023-05-10', 1800.00),
('Fernanda Alves', 'Garçom', '61988880002', '2024-01-15', 1800.00),
('Roberto Costa', 'Cozinheiro', '61988880003', '2022-08-20', 2500.00),
('Juliana Rocha', 'Gerente', '61988880004', '2021-03-05', 3500.00);

insert into pedido (id_cliente, id_mesa, data_pedido, status, id_funcionario) values
(1, 2, '2026-03-12', 'aberto', 1),
(2, 4, '2026-03-12', 'aberto', 2),
(3, 2, '2026-03-11', 'pago', 1);

insert into item_pedido (id_pedido, id_prato, quantidade) values
(1, 1, 1),
(1, 4, 2),
(2, 2, 1),
(2, 5, 1),
(3, 3, 1),
(3, 6, 2);

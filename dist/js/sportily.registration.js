(function() {
  var module;

  module = angular.module('sportily.registration', ['sportily.registration.controller', 'sportily.registration.directive', 'sportily.registration.services', 'sportily.registration.filters', 'sportily.registration.templates', 'sportily.registration.forms']);

}).call(this);

(function() {
  var NO_VALID_ROLES_MESSAGE, module;

  module = angular.module('sportily.registration.controller', ['sportily.api', 'sportily.registration.forms']);

  NO_VALID_ROLES_MESSAGE = 'Please select at least one valid role.';

  module.controller('SportilyRegistrationCtrl', [
    '$scope', '$q', 'Form', 'AgeGroups', 'Organisations', 'Members', 'People', 'Roles', 'Seasons', 'Teams', 'RegistrationRoles', 'Users', 'CustomRegistrationFields', 'SportilyApi', function($scope, $q, Form, AgeGroups, Organisations, Members, People, Roles, Seasons, Teams, RegistrationRoles, Users, CustomRegistrationFields, SportilyApi) {
      var checkParentalConsentForms, fetchAgeGroups, fetchMember, fetchOrganisation, fetchRoles, fetchSeasons, fetchTeams, findRole, roleIsValid, saveAll, saveMember, savePerson, saveRoles, saveUser, verifyRoles;
      $scope.user = {};
      $scope.person = {
        marketing_opt_in: false
      };
      $scope.member = {
        photography: null,
        no_photography: null,
        parent_email: ''
      };
      $scope.roles = [
        {
          type: null
        }
      ];
      $scope.complete = false;
      $scope.hasParentalConsentForm = false;
      $scope.isUnder18 = false;
      fetchRoles = function() {
        var parentOrgId;
        parentOrgId = $scope.organisation && $scope.organisation.parent_id ? $scope.organisation.parent_id : $scope.organisationId;
        return RegistrationRoles.one('register').get({
          'parent_organisation_id': parentOrgId,
          'email': $scope.user.email,
          'season_id': $scope.state.selectedSeason
        }).then(function(roles) {
          $scope.typeOptions = roles;
          return $scope.requestedRoles = false;
        });
      };
      $scope.state = {
        agreement: false,
        dateOfBirth: '',
        selectedSeason: null,
        selectedRegionId: null,
        selectedAgeGroupId: null
      };
      $scope.findUser = function() {
        Users.getList({
          email: $scope.user.email
        }).then(function(response) {
          $scope.state.userExists = _.first(response).exists;
          return $scope.user.id = _.first(response).id;
        });
        fetchRoles();
        return false;
      };
      findRole = function(type) {
        var ref, ref1, regionRoles;
        if (!(type && $scope.typeOptions)) {
          return null;
        }
        regionRoles = ((ref = $scope.typeOptions[$scope.state.selectedRegionId]) != null ? ref.data : void 0) || ((ref1 = $scope.typeOptions[$scope.organisationId]) != null ? ref1.data : void 0) || $scope.typeOptions.data || [];
        return _(regionRoles).find(function(t) {
          return t.system_role === type;
        });
      };
      $scope.requiresTeam = function(type) {
        var role;
        if (!type) {
          return false;
        }
        role = findRole(type);
        return !!(role && role.requires_team);
      };
      $scope.addRole = function() {
        return $scope.roles.push({
          type: null
        });
      };
      $scope.removeRole = function(toBeRemoved) {
        return $scope.roles = $scope.roles.filter(function(role) {
          return role !== toBeRemoved;
        });
      };
      roleIsValid = function(role) {
        var rule;
        if (!(role && role.type)) {
          return false;
        }
        rule = findRole(role.type);
        return Boolean(rule && (!rule.requires_team || role.team_id));
      };
      verifyRoles = function() {
        var valid;
        valid = _.some($scope.roles, roleIsValid);
        if (!valid) {
          throw NO_VALID_ROLES_MESSAGE;
        }
      };
      $scope.save = function() {
        $scope.saving = true;
        return Form.isValid($scope).then(verifyRoles).then(saveAll).then(function(member) {
          var season;
          $scope.member = member;
          $scope.complete = true;
          $scope.error = null;
          season = _.find($scope.seasons, (function(_this) {
            return function(s) {
              return s.id === $scope.state.selectedSeason;
            };
          })(this));
          $scope.confirmationMessage = $scope.confirmationMessage.replace('SEASON_NAME', season.name);
          $scope.saving = false;
          window.parent.postMessage('scroll_top', '*');
          return window.scrollTo(0, 0);
        })["catch"](function(response) {
          $scope.saving = false;
          return (Form.showErrors($scope))(response);
        });
      };
      fetchSeasons = function() {
        return Seasons.getList({
          'organisation_id': $scope.organisationId
        }).then(function(seasons) {
          return $scope.seasons = seasons.filter(function(s) {
            return s.status === 'open';
          });
        });
      };
      fetchMember = function() {
        return Members.one($scope.member_id).get({
          'includes': 'customRegistrationFields'
        });
      };
      fetchOrganisation = function() {
        return Organisations.one($scope.organisationId).get({
          include: 'regions'
        }).then(function(organisation) {
          $scope.organisation = organisation;
          $scope.regions = organisation.regions.data.map(function(r) {
            return {
              id: r.id,
              name: r.name
            };
          });
          $scope.regions.unshift({
            id: organisation.id,
            name: organisation.name
          });
          $scope.activeCompetitionId = organisation.active_competition_id;
          if (!organisation.regions.data.length) {
            $scope.state.selectedRegionId = organisation.id;
          }
          $scope.hasParentalConsentForm = organisation.has_parental_consent_form || false;
          checkParentalConsentForms(organisation);
          return CustomRegistrationFields.getList({
            'organisation_id': organisation.id,
            'parent_organisation_id': organisation.parent_id,
            'show_on_registration_form': 1
          }).then(function(fields) {
            return $scope.customRegistrationFields = fields;
          });
        });
      };
      checkParentalConsentForms = function(organisation) {
        var params;
        if ($scope.hasParentalConsentForm) {
          return;
        }
        params = {
          organisation_id: organisation.id
        };
        return SportilyApi.all('question-forms').getList(params).then(function(forms) {
          if (_.some(forms, function(f) {
            return f.isParentalConsent;
          })) {
            return $scope.hasParentalConsentForm = true;
          } else if (organisation.parent_id) {
            return SportilyApi.all('question-forms').getList({
              organisation_id: organisation.parent_id
            }).then(function(parentForms) {
              if (_.some(parentForms, function(f) {
                return f.isParentalConsent && f.shareWithChildOrganisations;
              })) {
                return $scope.hasParentalConsentForm = true;
              }
            });
          }
        });
      };
      fetchAgeGroups = function() {
        var filter;
        filter = {
          season_id: $scope.state.selectedSeason
        };
        return AgeGroups.getList(filter).then(function(ageGroups) {
          return $scope.ageGroups = ageGroups;
        });
      };
      fetchTeams = function(ageGroupId, roles) {
        var filter;
        filter = {
          age_group_id: ageGroupId,
          organisation_id: $scope.state.selectedRegionId
        };
        return Teams.getList(filter).then(function(teams) {
          return roles.teams = teams.filter(function(t) {
            return t.competitions.data.length;
          });
        });
      };
      saveAll = function() {
        var data, roles;
        roles = $scope.roles.map(function(r) {
          var rule;
          rule = findRole(r.type);
          if (rule && !rule.requires_team) {
            r.competition_id = null;
            r.organisation_id = $scope.state.selectedRegionId || $scope.organisationId;
          }
          return r;
        });
        if (($scope.member.photography != null) && $scope.member.photography !== '') {
          $scope.member.no_photography = $scope.member.photography === 'no' || $scope.member.photography === 'false' || $scope.member.photography === false;
        }
        data = {
          user: $scope.user,
          person: $scope.person,
          member: $scope.member,
          roles: roles
        };
        return SportilyApi.all('members').customPOST(data, 'register');
      };
      saveUser = function() {
        if ($scope.user.email) {
          return Users.post($scope.user);
        } else {
          return $q.when({
            id: null
          });
        }
      };
      savePerson = function(user) {
        $scope.person.user_id = user.id;
        return People.post($scope.person);
      };
      saveMember = function(person) {
        $scope.member.person_id = person.id;
        return Members.post($scope.member);
      };
      saveRoles = function(member) {
        $scope.member_id = member.id;
        return $scope.roles.reduce((function(_this) {
          return function(p, role) {
            role.member_id = member.id;
            return p.then(function() {
              return Roles.post(role);
            });
          };
        })(this), $q.resolve());
      };
      fetchSeasons();
      $scope.getTeams = function(role) {
        return fetchTeams(role.selectedAgeGroupId, role);
      };
      $scope.$watch('state.selectedSeason', function(value) {
        var currentNoPhotography, currentParentEmail, currentPhotography;
        if ($scope.state.selectedSeason) {
          currentParentEmail = $scope.member ? $scope.member.parent_email || '' : '';
          currentPhotography = $scope.member ? $scope.member.photography : null;
          currentNoPhotography = $scope.member ? $scope.member.no_photography : null;
          $scope.member = {
            season_id: $scope.state.selectedSeason,
            photography: currentPhotography,
            no_photography: currentNoPhotography,
            parent_email: currentParentEmail,
            customRegistrationFields: {
              data: []
            }
          };
          fetchOrganisation();
          return fetchAgeGroups();
        }
      });
      $scope.findCustomField = function(field) {
        var f;
        f = _.find($scope.member.customRegistrationFields.data, function(c) {
          return c.custom_registration_field_id === field.id;
        });
        if (f && field.type === 'date') {
          moment(f.answer, 'DD/MM/YYYY', true).toDate();
        }
        if (f) {
          return f;
        }
        f = {
          custom_registration_field_id: field.id,
          answer: "",
          member_id: $scope.member.id
        };
        $scope.member.customRegistrationFields.data.push(f);
        return f;
      };
      $scope.$watch('state.dateOfBirth', function(value) {
        var dob, input, output;
        input = 'DD/MM/YYYY';
        output = 'YYYY-MM-DD';
        dob = (function() {
          switch (false) {
            case !(value instanceof Date):
              return moment(value);
            default:
              return moment(value, input, true);
          }
        })();
        if (dob.isValid()) {
          $scope.person.date_of_birth = dob.format(output);
          $scope.isUnder18 = moment().diff(dob, 'years') < 18;
        } else {
          $scope.isUnder18 = false;
        }
        if ($scope.form['date_of_birth']) {
          return $scope.form['date_of_birth'].$setValidity('date', dob.isValid());
        }
      });
      return $scope.$watch('member.photography', function(value) {
        if ((value != null) && value !== '') {
          return $scope.member.no_photography = value === 'no' || value === 'false' || value === false;
        } else if ($scope.member) {
          return $scope.member.no_photography = null;
        }
      });
    }
  ]);

}).call(this);

(function() {
  var module;

  module = angular.module('sportily.registration.directive', []);

  module.directive('sportilyRegistration', function() {
    return {
      restrict: 'E',
      controller: 'SportilyRegistrationCtrl',
      templateUrl: 'templates/sportily/registration/form.html',
      scope: {
        organisationId: '@organisation',
        agreementMessage: '@',
        confirmationMessage: '@',
        adminUrl: '@',
        paid: '='
      }
    };
  });

  module.directive('paymentButton', function($q, StripeService, Organisations, PaymentService, Members, Restangular) {
    var arePaymentsPossible, getNationalId, getTotal;
    getTotal = function(member) {
      if (member.financial_summary) {
        return member.financial_summary.owed.total;
      }
    };
    getNationalId = function(member) {
      var nationalId, orgs;
      orgs = null;
      nationalId = null;
      orgs = member.financial_summary.owed.organisations;
      Object.getOwnPropertyNames(orgs).forEach(function(prop) {
        if (orgs[prop].type === 'national') {
          return nationalId = prop;
        }
      });
      return nationalId;
    };
    arePaymentsPossible = function($scope) {
      var nationalId;
      nationalId = null;
      $scope.paymentsConfigured = false;
      if ($scope.member && $scope.member.financial_summary) {
        return Organisations.one($scope.selectedRegionId).get({
          include: 'payment_details'
        }).then(function(paymentOrganisation) {
          $scope.paymentOrganisation = paymentOrganisation;
          return $scope.paymentsConfigured = paymentOrganisation.payment_details.stripe_user_id;
        });
      }
    };
    return {
      restrict: 'E',
      scope: {
        member: '=',
        email: '=',
        message: '=',
        organisationId: '=',
        selectedRegionId: '='
      },
      template: '<button type="button" ng-if="paymentsConfigured && total > 0" ng-click="pay()" class="btn btn-primary">Pay Now</button>',
      controller: function($scope) {
        arePaymentsPossible($scope);
        $scope.total = getTotal($scope.member);
        return $scope.pay = function() {
          return StripeService.getSession($scope.total, $scope.email, "Sportily League Fees", $scope.paymentOrganisation.name + ' League Registration Fees', $scope.paymentOrganisation.payment_details, $scope.member).then(function(session) {
            return PaymentService.take(session.id, $scope.member, $scope.amount, $scope.paymentOrganisation).then(function() {
              return session;
            });
          }).then(function(session) {
            return StripeService.redirectToPayment($scope.paymentOrganisation.payment_details.stripe_user_id, session.id);
          });
        };
      }
    };
  });

}).call(this);

(function() {
  var module;

  module = angular.module('sportily.registration.filters', []);

  module.filter('forOrganisation', function() {
    return function(teams, id) {
      return _.filter(teams, function(team) {
        return _.some(team.competitions.data, {
          organisation_id: id
        });
      });
    };
  });

  module.filter('forCompetition', function() {
    return function(teams, id) {
      return _.filter(teams, function(team) {
        return _.some(team.competitions.data, {
          id: id
        });
      });
    };
  });

  module.filter('money', function(currencyFilter) {
    return function(input) {
      if (input) {
        return currencyFilter(input / 100, '£');
      } else {
        return '–';
      }
    };
  });

}).call(this);

(function() {
  var module;

  module = angular.module('sportily.registration.forms', []);

  String.prototype.ucfirst = function() {
    return this.charAt(0).toUpperCase() + this.slice(1);
  };

  module.directive('serverError', function() {
    return {
      restrict: 'A',
      require: '?ngModel',
      scope: {
        model: '=ngModel'
      },
      link: function(scope, element, attrs, ngModel) {
        return scope.$watch('model', function() {
          return _.each(ngModel.$error, function(value, key) {
            if (key.startsWith('validation.')) {
              return ngModel.$setValidity(key, true);
            }
          });
        });
      }
    };
  });

  module.directive('errors', function() {
    return {
      restrict: 'E',
      require: ['^form', '^field'],
      templateUrl: 'templates/sportily/registration/errors.html'
    };
  });

  module.directive('info', function() {
    return {
      restrict: 'E',
      require: ['^form', '^field'],
      transclude: true,
      templateUrl: 'templates/sportily/registration/info.html',
      scope: true,
      link: function(scope, element, attrs, ctrl) {
        scope.form = ctrl[0];
        return scope.name = ctrl[1].name();
      }
    };
  });

  module.directive('field', function() {
    return {
      restrict: 'E',
      require: '^form',
      transclude: true,
      templateUrl: 'templates/sportily/registration/field.html',
      scope: {
        name: '@',
        label: '@'
      },
      link: function(scope, element, attrs, form) {
        scope.form = form;
        return scope.displayLabel = (function() {
          switch (scope.label) {
            case void 0:
              return scope.name.ucfirst().replace('_', ' ');
            case 'empty':
              return '';
            case 'none':
              return '';
            default:
              return scope.label;
          }
        })();
      },
      controller: [
        '$scope', function($scope) {
          this.name = function() {
            return $scope.name;
          };
          this.label = function() {
            return $scope.label;
          };
        }
      ]
    };
  });

  module.factory('Form', function($window, $q) {
    return {
      showErrors: function(scope) {
        return function(response) {
          $window.scrollTo(0, 0);
          if (response.data) {
            scope.error = response.data.error_description;
            return _.each(response.data.validation_messages, function(errors, key) {
              var targetKey;
              targetKey = !scope.form[key] && key === 'no_photography' && scope.form['photography'] ? 'photography' : key;
              if (scope.form[targetKey]) {
                return _.each(errors, function(error) {
                  return scope.form[targetKey].$setValidity(error, false);
                });
              }
            });
          } else {
            return scope.error = response;
          }
        };
      },
      isValid: function(scope) {
        if (scope.form.$valid) {
          return $q.when();
        } else {
          return $q.reject('There are errors in the form.');
        }
      }
    };
  });

}).call(this);

(function() {
  var module;

  module = angular.module('sportily.registration.services', ['sportily.api']);

  module.factory('StripeService', function($q, StripePublishableKey, SportilyApi) {
    return {
      getSession: function(amount, email, name, description, organisation, member) {
        var params;
        params = {
          amount: amount,
          email: email,
          name: name,
          source: 'website',
          description: description,
          organisation_id: organisation.id
        };
        if (member != null) {
          if (member.id != null) {
            params.member_id = member.id;
          }
          if (member.season_id != null) {
            params.season_id = member.season_id;
          }
        }
        return SportilyApi.all('stripe').customGET('', params);
      },
      redirectToPayment: function(stripeAccountId, sessionId) {
        var stripe;
        stripe = Stripe(StripePublishableKey, {
          stripeAccount: stripeAccountId
        });
        return stripe.redirectToCheckout({
          sessionId: sessionId
        });
      }
    };
  });

  module.factory('PaymentService', function($q, Transactions, Payments) {
    var getNational, getRegionals;
    getNational = function(member) {
      var national, orgs;
      orgs = null;
      national = [];
      orgs = member.financial_summary.owed.organisations;
      Object.getOwnPropertyNames(orgs).forEach(function(prop) {
        if (orgs[prop].type === 'national') {
          orgs[prop].id = prop;
          return national = orgs[prop];
        }
      });
      return national;
    };
    getRegionals = function(member) {
      var orgs, regions;
      orgs = null;
      regions = [];
      orgs = member.financial_summary.owed.organisations;
      Object.getOwnPropertyNames(orgs).forEach(function(prop) {
        if (orgs[prop].type === 'regional') {
          orgs[prop].id = prop;
          return regions.push(orgs[prop]);
        }
      });
      return regions;
    };
    return {
      take: function(stripeSessionId, member, amount, paymentOrganisation) {
        var national, nationalPromise, promises, regions;
        national = getNational(member);
        regions = getRegionals(member);
        promises = regions.map(function(region) {
          return Transactions.post({
            type: 'standard',
            amount: region.total,
            source_id: member.id,
            target_id: null,
            status: 'pending',
            organisation_id: region.id,
            target_organisation_id: paymentOrganisation.payment_details.id,
            method: "online"
          });
        });
        if (national.total > 0) {
          nationalPromise = Transactions.post({
            type: 'standard',
            amount: national.total,
            source_id: member.id,
            target_id: null,
            status: 'pending',
            organisation_id: national.id,
            target_organisation_id: paymentOrganisation.payment_details.id,
            method: "online"
          });
          promises.push(nationalPromise);
        }
        return $q.all(promises).then(function(transactions) {
          return Payments.post({
            amount: member.financial_summary.owed.total,
            organisation_id: paymentOrganisation.payment_details.id,
            stripe_payment_token: stripeSessionId,
            transaction_ids: transactions.map(function(transaction) {
              return transaction.id;
            })
          });
        });
      }
    };
  });

}).call(this);
